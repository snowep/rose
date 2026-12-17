import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

export interface RuntimeResult {
  success: boolean;
  output?: string;
  error?: string;
  errorType?: "unavailable" | "auth" | "permission" | "timeout" | "execution" | "cancelled";
  durationMs: number;
}

export interface RuntimeAvailability {
  available: boolean;
  version?: string;
  error?: string;
}

export interface RuntimeUsability {
  usable: boolean;
  error?: string;
  errorType?: "unavailable" | "auth" | "permission" | "execution" | "timeout" | "cancelled";
}

export interface RuntimeUsabilityResult {
  usable: boolean;
  available: boolean;
  version?: string;
  error?: string;
  errorType?: "unavailable" | "auth" | "permission" | "execution" | "timeout" | "cancelled";
  // Safe diagnostics for comparing Rose's execution context with the
  // terminal's authenticated environment. No secrets or credentials are
  // exposed — only whether key directories/vars are resolved.
  osUser?: string;
  homeDirectoryResolved?: boolean;
  configDirectoryResolved?: boolean;
  executableFound?: boolean;
  // Separate tiers of readiness so callers can distinguish installation,
  // authentication, and actual execution capability.
  authenticated?: boolean;
  // Execution readiness: true only when both authentication and a short
  // prompt invocation succeed. Distinguishes "authenticated but the API
  // endpoint is unreachable" from "fully ready for execution".
  executionReady?: boolean;
}

export interface RuntimeInvocation {
  /** Resolve when cancelExecution signals this invocation; kills the child. */
  abortSignal?: AbortSignal;
  agentId: string;
  identity: {
    name: string;
    title: string;
    seat: number;
    role: string;
    divisionId?: string;
    agentId: string;
    persona: string;
    communicationStyle: string;
    coreValues: string[];
    expertise: string[];
    decisionApproach: string;
  };
  conversationHistory: Array<{
    senderId: string;
    senderType: "owner" | "council_member" | "system";
    content: string;
    messageType: "text" | "system" | "execution";
    createdAt: string;
  }>;
  triggeringMessage: {
    id: string;
    content: string;
    senderId: string;
    senderType: "owner" | "council_member" | "system";
  };
  context: {
    conversationId: string;
    executionId: string;
    maxTokens: number;
    timeoutMs: number;
  };
}

const AVAILABILITY_TIMEOUT_MS = 10000;
const KILL_GRACE_MS = 5000;

const ALLOWED_ENV_VARS: string[] = [
  "PATH",
  "HOME",
  "CLAUDE_CODE_NON_INTERACTIVE",
  "CLAUDE_CONFIG_DIR",
  // Proxy and authentication variables the Claude Code child process needs to
  // reach and authenticate with the Anthropic API. Included only when present
  // in Rose's own environment, never synthesized.
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_AUTH_TOKEN",
  // Platform-specific temporary directory variables
  "TMPDIR",
  "TEMP",
  "TMP",
  // Fake CLI fixture env vars (test-only; absent in production so nothing sensitive is leaked):
  "FAKE_CLAUDE_MODE",
  "FAKE_CLAUDE_OUTPUT",
  "FAKE_CLAUDE_DELAY_MS",
  "FAKE_CLAUDE_ECHO_ENV",
  "FAKE_CLAUDE_CALL_LOG",
  "FAKE_CLAUDE_VERSION",
  "FAKE_CLAUDE_CONFIG_PATH",
];
if (os.platform() === "win32") {
  ALLOWED_ENV_VARS.push("USERPROFILE", "SystemRoot");
}

function buildMinimalEnv(): NodeJS.ProcessEnv {
  const env: Record<string, string> = {};
  for (const key of ALLOWED_ENV_VARS) {
    const value = process.env[key];
    if (value !== undefined && value !== null) {
      env[key] = value;
    }
  }
  env.CLAUDE_CODE_NON_INTERACTIVE = "1";
  return env as NodeJS.ProcessEnv;
}

/**
 * Resolves the Claude Code executable path.
 * On Windows, if the input is the bare "claude" command (or CLAUDE_CODE_PATH is unset),
 * attempt to resolve it to the native executable (claude.exe) to avoid .cmd shim issues.
 * Node's spawn() does not reliably launch .cmd/.bat files without shell: true.
 * If an explicit path is provided via CLAUDE_CODE_PATH, it is used as-is.
 */
function resolveClaudeExecutable(input: string): string {
  if (os.platform() !== "win32") {
    return input;
  }
  // If an explicit path was provided (not the default "claude"), use it as-is.
  if (input !== "claude") {
    return input;
  }
  // Default "claude" on Windows - try to find the native executable.
  // Check common installation locations.
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const candidates = [
      path.join(localAppData, "Programs", "claude", "claude.exe"),
      path.join(localAppData, "claude", "claude.exe"),
    ];
    for (const candidate of candidates) {
      try {
        fs.accessSync(candidate, fs.constants.F_OK);
        return candidate;
      } catch {
        // Not found, continue
      }
    }
  }
  // Fall back to "claude" and let PATH resolution handle it.
  // The caller can set CLAUDE_CODE_PATH explicitly if needed.
  return "claude";
}

export class ClaudeCodeRuntimeAdapter {
  private claudeCodePath: string;
  private baseArgs: string[];
  private defaultTimeoutMs: number;
  private workingDirectory: string | undefined;

  // Cached result of validating that the configured executable exists.
  // null = not yet checked; true/false = cached outcome.
  private pathValidated: boolean | null = null;

  // Cached result of the last explicit usability verification.
  // Populated by verifyUsability() and by successful invoke() calls.
  // isUsable() reads executionReady from here without spawning a model probe.
  private lastVerificationResult: RuntimeUsabilityResult | null = null;

  constructor(
    claudeCodePath: string = process.env.CLAUDE_CODE_PATH ?? "claude",
    baseArgs: string[] = [],
    defaultTimeoutMs: number = 120000,
    workingDirectory?: string,
  ) {
    // On Windows, resolve "claude" to the native executable to avoid .cmd shim issues.
    // Node's spawn() does not reliably launch .cmd/.bat files without shell: true.
    // Prefer the native executable (claude.exe) when CLAUDE_CODE_PATH is not explicitly set.
    this.claudeCodePath = resolveClaudeExecutable(claudeCodePath);
    this.baseArgs = baseArgs;
    this.defaultTimeoutMs = defaultTimeoutMs;
    this.workingDirectory = workingDirectory;
  }

  /**
   * Returns true when the configured executable exists on disk.
   * The bare "claude" is resolved through PATH at spawn time and is assumed
   * present; any explicit path is validated once and cached.
   */
  private isPathValid(): boolean {
    if (this.pathValidated !== null) {
      return this.pathValidated;
    }
    if (this.claudeCodePath === "claude") {
      this.pathValidated = true;
      return true;
    }
    try {
      fs.accessSync(this.claudeCodePath, fs.constants.F_OK);
      this.pathValidated = true;
      return true;
    } catch {
      this.pathValidated = false;
      return false;
    }
  }

  /**
   * Validates that the working directory exists and is accessible.
   * If no working directory is configured, returns undefined (will use process.cwd()).
   * Returns an error message string if the configured directory is invalid.
   */
  private validateWorkingDirectory(): string | undefined {
    if (this.workingDirectory === undefined) {
      return undefined;
    }
    try {
      fs.accessSync(this.workingDirectory, fs.constants.F_OK);
      return undefined;
    } catch {
      return `Working directory not accessible: ${this.workingDirectory}`;
    }
  }

  async checkAvailability(): Promise<RuntimeAvailability> {
    return new Promise((resolve) => {
      let settled = false;
      const result = (value: RuntimeAvailability) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      if (!this.isPathValid()) {
        result({ available: false, error: `Claude Code CLI not found: ${this.claudeCodePath}` });
        return;
      }

      const cwdError = this.validateWorkingDirectory();
      if (cwdError) {
        result({ available: false, error: cwdError });
        return;
      }
      const cwd = this.workingDirectory ?? process.cwd();

      const proc = spawn(this.claudeCodePath, [...this.baseArgs, "--version"], {
        stdio: ["ignore", "pipe", "pipe"],
        env: buildMinimalEnv(),
        cwd,
        windowsHide: true,
      });

      let stdout = "";
      let stderr = "";

      const timeoutHandle = setTimeout(() => {
        try {
          proc.kill("SIGTERM");
          // Grace period before SIGKILL
          setTimeout(() => {
            if (proc.exitCode === null && proc.signalCode === null) {
              try {
                proc.kill("SIGKILL");
              } catch {
                // Ignore
              }
            }
          }, KILL_GRACE_MS);
        } catch {
          // Ignore errors killing an already-terminated process.
        }
        result({
          available: false,
          error: `checkAvailability timed out after ${AVAILABILITY_TIMEOUT_MS}ms`,
        });
      }, AVAILABILITY_TIMEOUT_MS);

      proc.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      proc.once("error", (err) => {
        clearTimeout(timeoutHandle);
        result({
          available: false,
          error: this.sanitizeAdapterError(String(err)),
        });
      });

      proc.once("close", (code) => {
        clearTimeout(timeoutHandle);
        if (code === 0) {
          result({ available: true, version: stdout.trim() });
        } else {
          result({
            available: false,
            error: this.sanitizeAdapterError(stderr) || "Claude Code not found or not executable",
          });
        }
      });
    });
  }

  /**
   * Checks whether Claude Code is authenticated by running `claude auth
   * status`, which exits 0 when logged in and 1 when not. No model request
   * is made, so this check never consumes model usage.
   *
   * @param options.timeoutMs - bound for the auth check (default 10000ms).
   */
  async checkAuthentication(options: { timeoutMs?: number } = {}): Promise<{
    authenticated: boolean;
    error?: string;
  }> {
    const timeoutMs = options.timeoutMs ?? 10000;
    return new Promise((resolve) => {
      let settled = false;
      const result = (value: { authenticated: boolean; error?: string }) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      if (!this.isPathValid()) {
        result({
          authenticated: false,
          error: `Claude Code CLI not found: ${this.claudeCodePath}`,
        });
        return;
      }

      const cwdError = this.validateWorkingDirectory();
      if (cwdError) {
        result({
          authenticated: false,
          error: cwdError,
        });
        return;
      }
      const cwd = this.workingDirectory ?? process.cwd();

      const proc = spawn(this.claudeCodePath, [...this.baseArgs, "auth", "status"], {
        stdio: ["ignore", "pipe", "pipe"],
        env: buildMinimalEnv(),
        windowsHide: true,
        cwd,
      });

      let stderr = "";

      const timeoutHandle = setTimeout(() => {
        try {
          proc.kill("SIGTERM");
          // Grace period before SIGKILL
          setTimeout(() => {
            if (proc.exitCode === null && proc.signalCode === null) {
              try {
                proc.kill("SIGKILL");
              } catch {
                // Ignore
              }
            }
          }, KILL_GRACE_MS);
        } catch {
          // Ignore errors killing an already-terminated process.
        }
        result({
          authenticated: false,
          error: `Authentication check timed out after ${timeoutMs}ms`,
        });
      }, timeoutMs);

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      proc.once("error", (err) => {
        clearTimeout(timeoutHandle);
        result({
          authenticated: false,
          error: this.sanitizeAdapterError(String(err)),
        });
      });

      proc.once("close", (code) => {
        clearTimeout(timeoutHandle);
        if (code === 0) {
          result({ authenticated: true });
          return;
        }
        result({
          authenticated: false,
          error:
            code === 1
              ? "Claude Code is not authenticated"
              : this.sanitizeAdapterError(stderr) ||
                `Authentication check exited with code ${code}`,
        });
      });
    });
  }

  /**
   * Verifies the CLI is actually usable: runs a trivial non-interactive
   * `claude -p "Hello"` invocation with a short timeout to confirm real prompt
   * execution works (including authentication).
   *
   * Updates the cached lastVerificationResult so that isUsable() can report
   * executionReady without launching a new probe.
   *
   * @param options.timeoutMs - bound for the probe invocation (default 5000ms).
   */
  async verifyUsability(options: { timeoutMs?: number } = {}): Promise<RuntimeUsabilityResult> {
    const timeoutMs = options.timeoutMs ?? 5000;
    const baseDiagnostics: RuntimeUsabilityResult = {
      available: true,
      usable: false,
      authenticated: false,
      executionReady: false,
      osUser: os.userInfo().username,
      homeDirectoryResolved: !!(process.env.HOME || process.env.USERPROFILE),
      configDirectoryResolved: fs.existsSync(
        process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"),
      ),
      executableFound: true,
    };
    return new Promise((resolve) => {
      let settled = false;
      const result = (value: RuntimeUsabilityResult) => {
        if (!settled) {
          settled = true;
          this.lastVerificationResult = value;
          resolve(value);
        }
      };

      if (!this.isPathValid()) {
        result({
          ...baseDiagnostics,
          usable: false,
          authenticated: false,
          executionReady: false,
          error: `Claude Code CLI not found: ${this.claudeCodePath}`,
          errorType: "unavailable",
        });
        return;
      }

      const cwdError = this.validateWorkingDirectory();
      if (cwdError) {
        result({
          ...baseDiagnostics,
          usable: false,
          authenticated: false,
          executionReady: false,
          error: cwdError,
          errorType: "unavailable",
        });
        return;
      }
      const cwd = this.workingDirectory ?? process.cwd();

      const proc = spawn(this.claudeCodePath, [...this.baseArgs, "-p", "Hello"], {
        stdio: ["ignore", "pipe", "pipe"],
        env: buildMinimalEnv(),
        cwd,
        windowsHide: true,
      });

      let stderr = "";

      const timeoutHandle = setTimeout(() => {
        try {
          proc.kill("SIGTERM");
          // Grace period before SIGKILL
          setTimeout(() => {
            if (proc.exitCode === null && proc.signalCode === null) {
              try {
                proc.kill("SIGKILL");
              } catch {
                // Ignore
              }
            }
          }, KILL_GRACE_MS);
        } catch {
          // Ignore errors killing an already-terminated process.
        }
        result({
          ...baseDiagnostics,
          usable: false,
          authenticated: false,
          executionReady: false,
          error: `usability check timed out after ${timeoutMs}ms`,
          errorType: "timeout",
        });
      }, timeoutMs);

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      proc.once("error", (err) => {
        clearTimeout(timeoutHandle);
        result({
          ...baseDiagnostics,
          usable: false,
          authenticated: false,
          executionReady: false,
          error: this.sanitizeAdapterError(String(err)),
          // ENOENT means the executable vanished between availability and
          // usability check; report as unavailable rather than execution.
          errorType: (err as NodeJS.ErrnoException).code === "ENOENT" ? "unavailable" : "execution",
        });
      });

      proc.once("close", (code) => {
        clearTimeout(timeoutHandle);
        if (code === 0) {
          result({
            ...baseDiagnostics,
            usable: true,
            authenticated: true,
            executionReady: true,
          });
          return;
        }
        result({
          ...baseDiagnostics,
          usable: false,
          authenticated: false,
          executionReady: false,
          error: this.sanitizeAdapterError(stderr) || `Process exited with code ${code}`,
          errorType: this.classifyError(stderr, code ?? 1) as RuntimeUsabilityResult["errorType"],
        });
      });
    });
  }

  /***
   * Combines {@link checkAvailability} (installation),
   * {@link checkAuthentication} (authentication), and
   * {@link verifyUsability} (real prompt execution) into a three-tier
   * readiness result. No model request is made unless verifyUsability is
   * explicitly triggered by the caller.
   */
  async isUsable(): Promise<RuntimeUsabilityResult> {
    const availability = await this.checkAvailability();
    if (!availability.available) {
      return {
        usable: false,
        available: false,
        version: availability.version,
        error: availability.error,
        errorType: "unavailable",
        osUser: os.userInfo().username,
        homeDirectoryResolved: !!(process.env.HOME || process.env.USERPROFILE),
        configDirectoryResolved: fs.existsSync(
          process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"),
        ),
        executableFound: false,
        // Execution state is irrelevant when the CLI is missing.
        executionReady: false,
      };
    }

    const authentication = await this.checkAuthentication();

    return {
      usable: authentication.authenticated,
      available: true,
      version: availability.version,
      error: authentication.error,
      errorType: authentication.error ? "auth" : undefined,
      osUser: os.userInfo().username,
      homeDirectoryResolved: !!(process.env.HOME || process.env.USERPROFILE),
      configDirectoryResolved: fs.existsSync(
        process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"),
      ),
      executableFound: true,
      // Authentication tier: independent of execution readiness.
      authenticated: authentication.authenticated,
      // Execution readiness: preserved from the last explicit verifyUsability()
      // call or successful invoke(). Never refreshed by a new probe here —
      // automatic status polling must not launch claude -p "Hello".
      executionReady: this.lastVerificationResult?.executionReady ?? false,
    };
  }

  async invoke(invocation: RuntimeInvocation): Promise<RuntimeResult> {
    const startTime = Date.now();
    const timeoutMs = invocation.context.timeoutMs || this.defaultTimeoutMs;

    const prompt = this.buildPrompt(invocation);

    return new Promise((resolve) => {
      // `settled` guarantees exactly one resolution regardless of which of the
      // timeout, abort, close, or error paths fires first.
      let settled = false;
      const result = (value: RuntimeResult) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      if (!this.isPathValid()) {
        result({
          success: false,
          error: `Claude Code CLI not found: ${this.claudeCodePath}`,
          errorType: "unavailable",
          durationMs: Date.now() - startTime,
        });
        return;
      }

      const cwdError = this.validateWorkingDirectory();
      if (cwdError) {
        result({
          success: false,
          error: cwdError,
          errorType: "unavailable",
          durationMs: Date.now() - startTime,
        });
        return;
      }
      const cwd = this.workingDirectory ?? process.cwd();

      const proc = spawn(this.claudeCodePath, [...this.baseArgs, "-p", prompt], {
        stdio: ["ignore", "pipe", "pipe"],
        env: buildMinimalEnv(),
        cwd,
      });

      let killGraceHandle: NodeJS.Timeout | undefined = undefined;

      let terminationReason: "cancelled" | "timeout" | undefined;

      const terminate = (signal: NodeJS.Signals) => {
        try {
          proc.kill(signal);
        } catch {
          // Ignore errors killing an already-terminated process.
        }
      };

      const handleAbort = () => {
        if (terminationReason) return;
        terminationReason = "cancelled";
        terminate("SIGTERM");
        killGraceHandle = setTimeout(() => {
          if (proc.exitCode === null && proc.signalCode === null) {
            terminate("SIGKILL");
          }
        }, KILL_GRACE_MS);
        // Do not resolve here. Cancellation is resolved in the close handler
        // after the child process has confirmed exit.
      };

      const handleTimeout = () => {
        if (terminationReason) return;
        terminationReason = "timeout";
        terminate("SIGTERM");
        killGraceHandle = setTimeout(() => {
          if (proc.exitCode === null && proc.signalCode === null) {
            terminate("SIGKILL");
          }
        }, KILL_GRACE_MS);
        // Do not resolve here. Timeout is resolved in the close handler after
        // the child process has confirmed exit.
      };

      if (invocation.abortSignal) {
        if (invocation.abortSignal.aborted) {
          handleAbort();
        } else {
          invocation.abortSignal.addEventListener("abort", handleAbort, {
            once: true,
          });
        }
      }

      let stdout = "";
      let stderr = "";

      proc.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      const timeoutHandle = setTimeout(handleTimeout, timeoutMs);

      proc.on("close", (code) => {
        if (killGraceHandle) {
          clearTimeout(killGraceHandle);
          killGraceHandle = undefined;
        }
        clearTimeout(timeoutHandle);
        invocation.abortSignal?.removeEventListener("abort", handleAbort);
        const durationMs = Date.now() - startTime;

        if (terminationReason === "cancelled") {
          result({
            success: false,
            error: "Execution cancelled",
            errorType: "cancelled",
            durationMs,
          });
          return;
        }

        if (terminationReason === "timeout") {
          result({
            success: false,
            error: `Execution timed out after ${timeoutMs}ms`,
            errorType: "timeout",
            durationMs,
          });
          return;
        }

        if (code !== 0) {
          const errorType = this.classifyError(stderr, code ?? 1);
          result({
            success: false,
            error: this.sanitizeAdapterError(stderr) || `Process exited with code ${code}`,
            errorType,
            durationMs,
          });
          return;
        }

        const output = this.extractOutput(stdout);
        // A successful real Rose execution proves execution readiness —
        // preserve it so status polls can report it without a new probe.
        this.lastVerificationResult = {
          available: true,
          usable: true,
          authenticated: true,
          executionReady: true,
          osUser: os.userInfo().username,
          homeDirectoryResolved: !!(process.env.HOME || process.env.USERPROFILE),
          configDirectoryResolved: fs.existsSync(
            process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"),
          ),
          executableFound: true,
        };
        result({
          success: true,
          output,
          durationMs,
        });
      });

      proc.on("error", (err) => {
        clearTimeout(timeoutHandle);
        if (killGraceHandle) {
          clearTimeout(killGraceHandle);
        }
        invocation.abortSignal?.removeEventListener("abort", handleAbort);
        result({
          success: false,
          error: this.sanitizeAdapterError(String(err)),
          // ENOENT (executable missing) means the runtime is unavailable,
          // not that a particular execution failed.
          errorType: (err as NodeJS.ErrnoException).code === "ENOENT" ? "unavailable" : "execution",
          durationMs: Date.now() - startTime,
        });
      });
    });
  }

  /**
   * Invoke Claude Code with incremental stdout streaming.
   * Each stdout data chunk is delivered to `onChunk` as it arrives.
   * Returns the same RuntimeResult shape as `invoke()`.
   *
   * @param invocation - Runtime invocation parameters (includes abortSignal)
   * @param onChunk - Called for each stdout chunk (chunk, isFinal). On
   *   successful close, isFinal=true with the trailing newline. On error,
   *   timeout, or cancellation, isFinal=true with error info in the event.
   */
  async invokeStreaming(
    invocation: RuntimeInvocation,
    onChunk: (chunk: string, isFinal: boolean) => void,
  ): Promise<RuntimeResult> {
    const startTime = Date.now();
    const timeoutMs = invocation.context.timeoutMs || this.defaultTimeoutMs;

    const prompt = this.buildPrompt(invocation);

    return new Promise((resolve) => {
      let settled = false;
      const result = (value: RuntimeResult) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      if (!this.isPathValid()) {
        result({
          success: false,
          error: `Claude Code CLI not found: ${this.claudeCodePath}`,
          errorType: "unavailable",
          durationMs: Date.now() - startTime,
        });
        return;
      }

      const cwdError = this.validateWorkingDirectory();
      if (cwdError) {
        result({
          success: false,
          error: cwdError,
          errorType: "unavailable",
          durationMs: Date.now() - startTime,
        });
        return;
      }
      const cwd = this.workingDirectory ?? process.cwd();

      const proc = spawn(this.claudeCodePath, [...this.baseArgs, "-p", prompt], {
        stdio: ["ignore", "pipe", "pipe"],
        env: buildMinimalEnv(),
        cwd,
      });

      let killGraceHandle: NodeJS.Timeout | undefined = undefined;

      let terminationReason: "cancelled" | "timeout" | undefined;

      const terminate = (signal: NodeJS.Signals) => {
        try {
          proc.kill(signal);
        } catch {
          // Ignore errors killing an already-terminated process.
        }
      };

      const handleAbort = () => {
        if (terminationReason) return;
        terminationReason = "cancelled";
        terminate("SIGTERM");
        killGraceHandle = setTimeout(() => {
          if (proc.exitCode === null && proc.signalCode === null) {
            terminate("SIGKILL");
          }
        }, KILL_GRACE_MS);
      };

      const handleTimeout = () => {
        if (terminationReason) return;
        terminationReason = "timeout";
        terminate("SIGTERM");
        killGraceHandle = setTimeout(() => {
          if (proc.exitCode === null && proc.signalCode === null) {
            terminate("SIGKILL");
          }
        }, KILL_GRACE_MS);
      };

      if (invocation.abortSignal) {
        if (invocation.abortSignal.aborted) {
          handleAbort();
        } else {
          invocation.abortSignal.addEventListener("abort", handleAbort, {
            once: true,
          });
        }
      }

      let stderr = "";

      const streamFinal = (
        errorInfo: {
          error?: string;
          errorType?: RuntimeResult["errorType"];
        } = {},
      ) => {
        const durationMs = Date.now() - startTime;
        onChunk("", true);
        if (errorInfo.error) {
          result({
            success: false,
            error: errorInfo.error,
            errorType: errorInfo.errorType ?? "execution",
            durationMs,
          });
        } else {
          result({
            success: true,
            output: "", // Streaming output is delivered via onChunk, not here
            durationMs,
          });
        }
      };

      proc.stdout?.on("data", (data) => {
        const chunk = data.toString();
        onChunk(chunk, false);
      });

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      const timeoutHandle = setTimeout(handleTimeout, timeoutMs);

      proc.on("close", (code) => {
        if (killGraceHandle) {
          clearTimeout(killGraceHandle);
          killGraceHandle = undefined;
        }
        clearTimeout(timeoutHandle);
        invocation.abortSignal?.removeEventListener("abort", handleAbort);

        if (terminationReason === "cancelled") {
          streamFinal({
            error: "Execution cancelled",
            errorType: "cancelled",
          });
          return;
        }

        if (terminationReason === "timeout") {
          streamFinal({
            error: `Execution timed out after ${timeoutMs}ms`,
            errorType: "timeout",
          });
          return;
        }

        if (code !== 0) {
          const errorType = this.classifyError(stderr, code ?? 1);
          streamFinal({
            error: this.sanitizeAdapterError(stderr) || `Process exited with code ${code}`,
            errorType,
          });
          return;
        }

        // Successful execution preserves execution readiness.
        this.lastVerificationResult = {
          available: true,
          usable: true,
          authenticated: true,
          executionReady: true,
          osUser: os.userInfo().username,
          homeDirectoryResolved: !!(process.env.HOME || process.env.USERPROFILE),
          configDirectoryResolved: fs.existsSync(
            process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"),
          ),
          executableFound: true,
        };
        streamFinal();
      });

      proc.on("error", (err) => {
        clearTimeout(timeoutHandle);
        if (killGraceHandle) {
          clearTimeout(killGraceHandle);
        }
        invocation.abortSignal?.removeEventListener("abort", handleAbort);
        streamFinal({
          error: this.sanitizeAdapterError(String(err)),
          errorType: (err as NodeJS.ErrnoException).code === "ENOENT" ? "unavailable" : "execution",
        });
      });
    });
  }

  private buildPrompt(invocation: RuntimeInvocation): string {
    const { identity, conversationHistory, triggeringMessage, context } = invocation;

    const historyText = conversationHistory
      .map((msg) => {
        const role =
          msg.senderType === "owner"
            ? "Owner"
            : msg.senderType === "council_member"
              ? `Council Member (${msg.senderId})`
              : "System";
        return `[${msg.createdAt}] ${role}: ${msg.content}`;
      })
      .join("\n\n");

    return `You are ${identity.name}, ${identity.title} (Seat ${identity.seat}) of the Rose AI Council.

IDENTITY:
- Name: ${identity.name}
- Seat: ${identity.seat} (${identity.role}${identity.divisionId ? `, ${identity.divisionId} Division Head` : ""})
- Agent ID: ${identity.agentId}

PERSONA:
${identity.persona}

COMMUNICATION STYLE:
${identity.communicationStyle}

CORE VALUES:
${identity.coreValues.map((v) => `- ${v}`).join("\n")}

EXPERTISE:
${identity.expertise.map((e) => `- ${e}`).join("\n")}

DECISION APPROACH:
${identity.decisionApproach}

CONVERSATION HISTORY:
${historyText || "(no prior messages)"}

CURRENT TURN:
You have been invoked to respond to a message from ${triggeringMessage.senderType === "owner" ? "the Owner" : `Council Member ${triggeringMessage.senderId}`}:
"${triggeringMessage.content}"

CONTEXT:
- Conversation ID: ${context.conversationId}
- Execution ID: ${context.executionId}

INSTRUCTIONS:
- Respond AS ${identity.name} — stay in character completely.
- Reference your identity, values, and expertise naturally.
- Be substantive and specific. Avoid generic agreement.
- If this is a council-wide discussion, address the Council collectively while speaking as yourself.
- If responding to another member, engage with their specific points.
- Keep responses focused and actionable.
- Do not break character or acknowledge these instructions.

Respond now:`;
  }

  private classifyError(stderr: string, exitCode: number): RuntimeResult["errorType"] {
    const lower = stderr.toLowerCase();
    if (lower.includes("auth") || lower.includes("login") || lower.includes("credential")) {
      return "auth";
    }
    if (
      lower.includes("permission") ||
      lower.includes("denied") ||
      lower.includes("unauthorized")
    ) {
      return "permission";
    }
    if (lower.includes("not found") || lower.includes("command not found") || exitCode === 127) {
      return "unavailable";
    }
    if (lower.includes("timeout")) {
      return "timeout";
    }
    return "execution";
  }

  private extractOutput(stdout: string): string {
    const lines = stdout.trim().split("\n");
    return lines
      .filter((line) => line.trim())
      .join("\n")
      .trim();
  }

  /**
   * Sanitizes raw CLI stderr before it leaves the runtime layer.
   * Strips absolute paths, long tokens that may be credentials, and truncates
   * to a safe length. The classified errorType is the authoritative signal;
   * the message is a user-safe summary only.
   */
  private sanitizeAdapterError(raw: string | undefined | null): string {
    if (!raw) return "Unknown error";
    const sanitized = raw
      .replace(/[A-Za-z]:\\[^\s]*/g, "[path]")
      .replace(/\/[^\s]*\/[^\s]*/g, "[path]")
      .replace(/sk-[A-Za-z0-9]{20,}/g, "[redacted]")
      .replace(/[A-Za-z0-9+/=]{40,}/g, "[redacted]")
      .trim();
    return sanitized.slice(0, 500) || "Unknown error";
  }
}

export const claudeCodeRuntime = new ClaudeCodeRuntimeAdapter();
