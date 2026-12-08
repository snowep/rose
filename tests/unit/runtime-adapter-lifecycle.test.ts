import { ClaudeCodeRuntimeAdapter, type RuntimeInvocation } from "@/domains/council/runtime/index";
import { EventEmitter } from "node:events";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", (importActual) => {
  const actual = importActual as unknown as typeof import("node:child_process");
  return { ...actual, spawn: vi.fn() };
});

import { spawn } from "node:child_process";
const spawnMock = vi.mocked(spawn);

function versionChild(): any {
  const child: any = new EventEmitter();
  const stdout = new EventEmitter();
  child.killed = false;
  child.stdout = stdout;
  child.stderr = new EventEmitter();
  child.stdin = { end: () => {} };
  setTimeout(() => {
    stdout.emit("data", Buffer.from("fake-claude-cli 0.0.0 (test fixture)\n"));
    child.emit("close", 0);
  }, 0);
  return child;
}

function errorChild(code = "ENOENT"): any {
  const child: any = new EventEmitter();
  child.killed = false;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end: () => {} };
  setTimeout(() => {
    child.emit(
      "error",
      Object.assign(new Error(`Error: ${code}: no such file or directory`), {
        code,
      }),
    );
  }, 0);
  return child;
}

type MockChild = {
  killed: boolean;
  stdout: { on: (ev: string, cb: (d: Buffer) => void) => void };
  stderr: { on: (ev: string, cb: (d: Buffer) => void) => void };
  on: (ev: string, cb: (...args: unknown[]) => void) => void;
  kill: (sig?: string) => void;
  stdin?: { end: () => void };
};

/** Builds a fake ChildProcess whose behavior is driven by FAKE_CLAUDE_MODE,
 *  mirroring the fake-claude-cli.js fixture so tests stay deterministic
 *  without real Claude Code credentials. */
function makeMockChild(mode: string, prompt: string, delayMs: number): MockChild {
  const emitter: Record<string, Array<(...args: unknown[]) => void>> = {};
  let resolved = false;

  function on(ev: string, cb: (...args: unknown[]) => void) {
    (emitter[ev] ??= []).push(cb);
  }
  function emit(ev: string, ...args: unknown[]) {
    for (const cb of emitter[ev] ?? []) cb(...args);
  }

  const kill = (sig?: string) => {
    // Real Node child_process.kill() does not close synchronously; the 'close'
    // event arrives on a later tick. Emitting asynchronously lets the adapter's
    // own timeout resolve() run first, which is what the timeout path relies on.
    setTimeout(() => {
      emit("close", null, sig);
      resolved = true;
    }, 0);
  };

  const child: MockChild = {
    killed: false,
    stdout: { on } as MockChild["stdout"],
    stderr: { on } as MockChild["stderr"],
    on,
    kill,
    stdin: { end: () => {} },
  };

  const stdoutWrite = (data: string) => {
    emit("data", Buffer.from(data));
  };
  const stderrWrite = (data: string) => {
    emit("data", Buffer.from(data));
  };

  setTimeout(() => {
    if (resolved) return;
    if (mode === "timeout") {
      // Never exits: the adapter's own timeout kills it.
      return;
    }
    resolved = true;
    if (mode === "auth") {
      stderrWrite("Authentication failed: credentials not found\n");
      emit("close", 1);
      return;
    }
    if (mode === "fail") {
      stderrWrite("Execution failed: simulated runtime error\n");
      emit("close", 1);
      return;
    }
    if (mode === "exit-nonzero") {
      stderrWrite("boom\n");
      emit("close", 3);
      return;
    }
    // "succeed" and "slow-succeed"
    stdoutWrite(`fake-claude response: ${prompt}\n`);
    emit("close", 0);
  }, delayMs);

  return child;
}

let spawnCalls: Array<{ cmd: string; args: string[]; env: Record<string, string> }> = [];
let currentMode = "succeed";
let currentDelay = 0;
let useRealSpawn = false;

function installSpawnMock(mode = "succeed", delayMs = 0, real = false) {
  currentMode = mode;
  currentDelay = delayMs;
  useRealSpawn = real;
  spawnCalls = [];
  spawnMock.mockImplementation(((cmd: string, args: string[], opts?: any) => {
    spawnCalls.push({
      cmd,
      args: args ?? [],
      env: (opts?.env ?? process.env) as Record<string, string>,
    });
    // Escape hatch: simulate Node spawn failure (ENOENT) so the adapter's
    // error path is exercised without a real CLI.
    if (useRealSpawn) {
      return errorChild();
    }
    // --version must look like a real CLI so checkAvailability works.
    if ((args ?? []).includes("--version")) {
      return versionChild();
    }
    const promptIdx = (args ?? []).indexOf("-p");
    const prompt = promptIdx >= 0 ? (args as string[]).slice(promptIdx + 1).join(" ") : "";
    return makeMockChild(currentMode, prompt, currentDelay);
  }) as any);
}

function makeInvocation(overrides: Partial<RuntimeInvocation> = {}): RuntimeInvocation {
  return {
    agentId: "agent-steve-jobs",
    identity: {
      name: "Steve Jobs",
      title: "Council Member (Founder)",
      seat: 1,
      role: "permanent-founder",
      agentId: "agent-steve-jobs",
      persona: "Visionary product leader.",
      communicationStyle: "Direct and decisive.",
      coreValues: ["Simplicity"],
      expertise: ["Product strategy"],
      decisionApproach: "User experience first.",
    },
    conversationHistory: [],
    triggeringMessage: {
      id: "msg-1",
      content: "Hello",
      senderId: "owner-principal",
      senderType: "owner",
    },
    context: {
      conversationId: "conv-1",
      executionId: "exec-1",
      maxTokens: 4096,
      timeoutMs: 5000,
    },
    ...overrides,
  } as RuntimeInvocation;
}

describe("ClaudeCodeRuntimeAdapter lifecycle (deterministic, fake CLI fixture)", () => {
  beforeEach(() => {
    installSpawnMock("succeed");
  });

  afterEach(() => {
    spawnMock.mockReset();
    currentMode = "succeed";
    currentDelay = 0;
    useRealSpawn = false;
    spawnCalls = [];
    delete process.env.FAKE_CLAUDE_MODE;
    delete process.env.FAKE_CLAUDE_ECHO_ENV;
  });

  it("spawns claude -p <prompt> and returns stdout on success", async () => {
    installSpawnMock("succeed");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(spawnCalls).toHaveLength(1);
    expect(spawnCalls[0]!.cmd).toBe("claude");
    expect(spawnCalls[0]!.args).toContain("-p");
    expect(result.success).toBe(true);
    // The fake CLI echoes back the full prompt the adapter built.
    expect(result.output).toContain("fake-claude response:");
    expect(result.output).toContain("Steve Jobs");
    expect(result.error).toBeUndefined();
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("passes CLAUDE_CODE_NON_INTERACTIVE=1 without mutating parent env", async () => {
    installSpawnMock("succeed");
    expect(process.env.CLAUDE_CODE_NON_INTERACTIVE).toBeUndefined();
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(result.success).toBe(true);
    expect(spawnCalls[0]!.env!.CLAUDE_CODE_NON_INTERACTIVE).toBe("1");
    // Parent env unchanged.
    expect(process.env.CLAUDE_CODE_NON_INTERACTIVE).toBeUndefined();
  });

  it("spawn failure: missing CLI resolves as unavailable without spawning", async () => {
    // An explicit path that fails fs.accessSync is rejected by isPathValid()
    // before spawn is ever invoked, so no child process is spawned.
    installSpawnMock("succeed", 0, true);
    const adapter = new ClaudeCodeRuntimeAdapter("definitely-not-a-real-cli-xyz", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(spawnCalls).toHaveLength(0);
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("unavailable");
    expect(String(result.error)).toContain("CLI not found");
  });

  it("spawn 'error' event with ENOENT is classified as unavailable", async () => {
    // The bare "claude" skips isPathValid(), so spawn IS invoked; the mock
    // simulates Node's spawn 'error' event (ENOENT = executable missing),
    // which invoke() maps to "unavailable" (runtime unavailable, not a failed
    // execution).
    installSpawnMock("succeed", 0, true);
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(spawnCalls).toHaveLength(1);
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("unavailable");
    expect(String(result.error)).toMatch(/ENOENT|no such file/i);
  });

  it("spawn 'error' event with a non-ENOENT code is classified as execution", async () => {
    installSpawnMock("succeed", 0, true);
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    // Override the mock to emit a non-ENOENT spawn error.
    spawnMock.mockImplementationOnce(() => errorChild("EACCES"));
    const result = await adapter.invoke(makeInvocation());

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("execution");
  });

  it("missing CLI: checkAvailability reports unavailable", async () => {
    installSpawnMock("succeed", 0, true);
    const adapter = new ClaudeCodeRuntimeAdapter("definitely-not-a-real-cli-xyz", [], 5000);
    const availability = await adapter.checkAvailability();

    expect(availability.available).toBe(false);
    expect(availability.error).toBeTruthy();
    expect(availability.version).toBeUndefined();
  });

  it("checkAvailability reports available when CLI responds to --version", async () => {
    installSpawnMock("succeed");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const availability = await adapter.checkAvailability();

    expect(availability.available).toBe(true);
    expect(availability.version).toContain("fake-claude-cli");
  });

  it("auth failure: non-zero exit with auth stderr is classified as auth", async () => {
    installSpawnMock("auth");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("auth");
    expect(result.error).toContain("Authentication failed");
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("non-zero exit with generic stderr is classified as execution", async () => {
    installSpawnMock("fail");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("execution");
    expect(result.error).toContain("simulated runtime error");
  });

  it("exit code 3 (exit-nonzero mode) is classified as execution", async () => {
    installSpawnMock("exit-nonzero");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const result = await adapter.invoke(makeInvocation());

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("execution");
    expect(result.error).toContain("boom");
  });

  it("timeout: adapter kills the child and returns timeout error type", async () => {
    installSpawnMock("timeout");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 300);
    const result = await adapter.invoke(
      makeInvocation({ context: { ...makeInvocation().context, timeoutMs: 300 } }),
    );

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("timeout");
    expect(result.error).toContain("timed out");
    expect(result.durationMs).toBeGreaterThanOrEqual(200);
  });

  it("cancellation: abort signal kills the child and returns cancelled", async () => {
    installSpawnMock("slow-succeed", 2000);
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 10000);
    const controller = new AbortController();
    const abortTimeout = setTimeout(() => controller.abort(), 150);

    const result = await adapter.invoke(
      makeInvocation({
        abortSignal: controller.signal,
        context: { ...makeInvocation().context, timeoutMs: 10000 },
      }),
    );

    clearTimeout(abortTimeout);
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("cancelled");
    expect(result.error).toBe("Execution cancelled");
    expect(result.durationMs).toBeLessThan(2000);
  });

  it("resolves exactly once per invocation (no duplicate resolution)", async () => {
    installSpawnMock("succeed");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);
    const promise = adapter.invoke(makeInvocation());

    let resolutionCount = 0;
    promise.then(() => {
      resolutionCount += 1;
    });

    const result = await promise;
    expect(result.success).toBe(true);
    expect(resolutionCount).toBe(1);
  });

  it("concurrent invocations are isolated and each resolves", async () => {
    installSpawnMock("succeed");
    const adapter = new ClaudeCodeRuntimeAdapter("claude", [], 5000);

    const results = await Promise.all([
      adapter.invoke(makeInvocation()),
      adapter.invoke(makeInvocation()),
    ]);

    expect(results).toHaveLength(2);
    expect(results.every((r) => r.success === true)).toBe(true);
    expect(spawnCalls).toHaveLength(2);
  });
});

describe("fake-claude-cli fixture (real spawn via node)", () => {
  it("spawns the fixture script directly and returns a successful response", async () => {
    const actual = (await vi.importActual(
      "node:child_process",
    )) as typeof import("node:child_process");
    const fixture = path.resolve("tests/fixtures/fake-claude-cli.js");
    const result = await new Promise<{
      code: number | null;
      out: string;
      err: string;
    }>((resolve) => {
      const proc = actual.spawn("node", [fixture, "-p", "hello fixture"], {
        env: {
          ...process.env,
          FAKE_CLAUDE_MODE: "succeed",
          FAKE_CLAUDE_OUTPUT: "hello fixture",
        },
      });
      let out = "";
      let err = "";
      proc.stdout?.on("data", (d: Buffer) => (out += d.toString()));
      proc.stderr?.on("data", (d: Buffer) => (err += d.toString()));
      proc.on("close", (code: number | null) => resolve({ code, out, err }));
      proc.on("error", (e: Error) => resolve({ code: null, out: "", err: e.message }));
      setTimeout(() => {
        proc.kill();
        resolve({ code: null, out, err: "timeout" });
      }, 5000);
    });
    expect(result.code).toBe(0);
    expect(result.out).toContain("hello fixture");
    expect(result.err).toBe("");
  });
});
