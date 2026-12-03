import { spawn } from "node:child_process";

export interface RuntimeResult {
  success: boolean;
  output?: string;
  error?: string;
  errorType?: "unavailable" | "auth" | "permission" | "timeout" | "execution" | "cancelled";
  durationMs: number;
}

export interface RuntimeInvocation {
  /** Resolved when cancelExecution signals this invocation; kills the child. */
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

export class ClaudeCodeRuntimeAdapter {
  private claudeCodePath: string;
  private defaultTimeoutMs: number;

  constructor(claudeCodePath: string = "claude", defaultTimeoutMs: number = 120000) {
    this.claudeCodePath = claudeCodePath;
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  async checkAvailability(): Promise<{ available: boolean; version?: string; error?: string }> {
    return new Promise((resolve) => {
      const proc = spawn(this.claudeCodePath, ["--version"], {
        stdio: ["ignore", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";

      proc.stdout?.on("data", (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on("data", (data) => {
        stderr += data.toString();
      });

      proc.on("close", (code) => {
        if (code === 0) {
          resolve({ available: true, version: stdout.trim() });
        } else {
          resolve({ available: false, error: stderr || "Claude Code not found or not executable" });
        }
      });

      proc.on("error", (err) => {
        resolve({ available: false, error: String(err) });
      });
    });
  }

  async invoke(invocation: RuntimeInvocation): Promise<RuntimeResult> {
    const startTime = Date.now();
    const timeoutMs = invocation.context.timeoutMs || this.defaultTimeoutMs;

    const prompt = this.buildPrompt(invocation);

    return new Promise((resolve) => {
      let aborted = false;
      const proc = spawn(this.claudeCodePath, ["-p", prompt], {
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, CLAUDE_CODE_NON_INTERACTIVE: "1" },
      });

      if (invocation.abortSignal) {
        if (invocation.abortSignal.aborted) {
          proc.kill("SIGTERM");
        } else {
          invocation.abortSignal.addEventListener(
            "abort",
            () => {
              aborted = true;
              proc.kill("SIGTERM");
            },
            { once: true },
          );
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

      const timeoutHandle = setTimeout(() => {
        proc.kill("SIGTERM");
        resolve({
          success: false,
          error: `Execution timed out after ${timeoutMs}ms`,
          errorType: "timeout",
          durationMs: Date.now() - startTime,
        });
      }, timeoutMs);

      proc.on("close", (code) => {
        clearTimeout(timeoutHandle);
        const durationMs = Date.now() - startTime;

        if (aborted) {
          resolve({
            success: false,
            error: "Execution cancelled",
            errorType: "cancelled",
            durationMs,
          });
          return;
        }

        if (code !== 0) {
          const errorType = this.classifyError(stderr, code ?? 1);
          resolve({
            success: false,
            error: stderr || `Process exited with code ${code}`,
            errorType,
            durationMs,
          });
          return;
        }

        const output = this.extractOutput(stdout);
        resolve({
          success: true,
          output,
          durationMs,
        });
      });

      proc.on("error", (err) => {
        clearTimeout(timeoutHandle);
        resolve({
          success: false,
          error: String(err),
          errorType: "execution",
          durationMs: Date.now() - startTime,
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
    if (lower.includes("not found") || lower.includes("command not found") || exitCode === 127) {
      return "unavailable";
    }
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
}

export const claudeCodeRuntime = new ClaudeCodeRuntimeAdapter();
