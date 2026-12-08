import { ClaudeCodeRuntimeAdapter, type RuntimeInvocation } from "@/domains/council/runtime/index";
import * as fs from "node:fs";
import * as path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const FIXTURE_DIR = path.join(process.cwd(), "tests/fixtures");
// Cross-platform fixture for the fake CLI:
// - All platforms: node fake-claude-cli.js (Node.js script, reads FAKE_CLAUDE_* env vars)
const FIXTURE_CMD = process.execPath;
const FIXTURE_BASE_ARGS = [path.join(FIXTURE_DIR, "fake-claude-cli.js")];
const CONFIG_FILE = path.join(FIXTURE_DIR, "fake-cli.config.txt");

function writeConfig(config: Record<string, string>): string {
  const content =
    Object.entries(config)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n") + "\n";
  // Write next to the fixture (for Windows .exe which reads local config)
  fs.writeFileSync(CONFIG_FILE, content);
  // Also write to temp file for Linux CI (read via FAKE_CLAUDE_CONFIG_PATH)
  const tempDir = process.env.TEMP || process.env.TMP || "/tmp";
  const tempConfigPath = path.join(tempDir, `fake-cli-config-${process.pid}-${Date.now()}.txt`);
  fs.writeFileSync(tempConfigPath, content);
  return tempConfigPath;
}

function setFakeCliConfig(config: Record<string, string>): void {
  // Write config to both fixture dir (Windows) and temp file (Linux CI)
  const configPath = writeConfig(config);
  process.env.FAKE_CLAUDE_CONFIG_PATH = configPath;
  // Also set individual env vars for the fixture's fallback (all platforms)
  for (const [k, v] of Object.entries(config)) {
    process.env[`FAKE_CLAUDE_${k.toUpperCase()}`] = v;
  }
}

function makeFakeAdapter(
  config: Record<string, string>,
  timeoutMs = 5000,
): ClaudeCodeRuntimeAdapter {
  setFakeCliConfig(config);
  return new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, timeoutMs);
}

function makeInvocation(overrides: Partial<RuntimeInvocation> = {}): RuntimeInvocation {
  return {
    agentId: "agent-council-chair",
    identity: {
      name: "Steve Jobs",
      title: "Council Chair (Founder)",
      seat: 1,
      role: "chair",
      agentId: "agent-council-chair",
      persona: "Visionary product leader.",
      communicationStyle: "Direct, decisive, and inspiring.",
      coreValues: ["Simplicity", "Excellence"],
      expertise: ["Product strategy"],
      decisionApproach: "Start with the user experience.",
    },
    conversationHistory: [
      {
        senderId: "owner-principal",
        senderType: "owner",
        content: "What should our Q1 focus be?",
        messageType: "text",
        createdAt: new Date("2026-01-01T00:00:00Z").toISOString(),
      },
    ],
    triggeringMessage: {
      id: "msg-1",
      content: "What should our Q1 focus be?",
      senderId: "owner-principal",
      senderType: "owner",
    },
    context: {
      conversationId: "conv-1",
      executionId: "exec-1",
      maxTokens: 4096,
      timeoutMs: 1000,
    },
    ...overrides,
  };
}

describe("ClaudeCodeRuntimeAdapter", () => {
  beforeEach(() => {
    // Clean up FAKE_CLAUDE_* env vars between tests to prevent pollution.
    for (const key of Object.keys(process.env)) {
      if (key.startsWith("FAKE_CLAUDE_")) {
        delete process.env[key];
      }
    }
  });

  it("constructs with defaults", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    expect(adapter).toBeDefined();
  });

  it("accepts custom path and timeout", () => {
    const adapter = new ClaudeCodeRuntimeAdapter("claude-custom", [], 5000);
    expect(adapter).toBeDefined();
  });

  it("builds prompt with identity and history", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const invocation = makeInvocation();
    // buildPrompt is private; test indirectly via behavior of output extraction
    // Use the public extractOutput through a cast for unit coverage
    const prompt = (
      adapter as unknown as { buildPrompt(i: RuntimeInvocation): string }
    ).buildPrompt(invocation);
    expect(prompt).toContain("Steve Jobs");
    expect(prompt).toContain("Council Chair (Founder)");
    expect(prompt).toContain("Seat 1");
    expect(prompt).toContain("Simplicity");
    expect(prompt).toContain("What should our Q1 focus be?");
    expect(prompt).toContain("Owner");
  });

  it("handles empty conversation history", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const invocation = makeInvocation({ conversationHistory: [] });
    const prompt = (
      adapter as unknown as { buildPrompt(i: RuntimeInvocation): string }
    ).buildPrompt(invocation);
    expect(prompt).toContain("(no prior messages)");
  });

  it("extracts output from stdout", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const extract = (adapter as unknown as { extractOutput(s: string): string }).extractOutput(
      "line1\n\nline2\n",
    );
    expect(extract).toBe("line1\nline2");
  });

  it("classifies unavailable error", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const classify = (
      adapter as unknown as { classifyError(s: string, c: number): string }
    ).classifyError("command not found", 127);
    expect(classify).toBe("unavailable");
  });

  it("classifies auth error", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const classify = (
      adapter as unknown as { classifyError(s: string, c: number): string }
    ).classifyError("authentication failed", 1);
    expect(classify).toBe("auth");
  });

  it("classifies permission error", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const classify = (
      adapter as unknown as { classifyError(s: string, c: number): string }
    ).classifyError("permission denied", 1);
    expect(classify).toBe("permission");
  });

  it("classifies generic execution error", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    const classify = (
      adapter as unknown as { classifyError(s: string, c: number): string }
    ).classifyError("something failed", 1);
    expect(classify).toBe("execution");
  });

  // --- Process lifecycle / failure-mode tests (deterministic, via fake CLI fixture) ---

  it("missing explicit CLI path is unavailable without throwing", async () => {
    const adapter = new ClaudeCodeRuntimeAdapter(
      path.join(FIXTURE_DIR, "does-not-exist.exe"),
      [],
      5000,
    );
    expect(adapter).toBeDefined();

    const result = await adapter.invoke(
      makeInvocation({ context: { ...makeInvocation().context, timeoutMs: 5000 } }),
    );
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("unavailable");
    expect(result.error).toContain("not found");
  });

  it("successful invoke returns output", async () => {
    const adapter = makeFakeAdapter({ mode: "success", output: "hello council" }, 5000);
    const result = await adapter.invoke(makeInvocation());
    expect(result.success).toBe(true);
    expect(result.output).toContain("hello council");
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("auth failure is classified as auth", async () => {
    const adapter = makeFakeAdapter({ mode: "auth" }, 5000);
    const result = await adapter.invoke(makeInvocation());
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("auth");
    expect(result.error).toContain("authentication failed");
  });

  it("permission denial is classified as permission", async () => {
    const adapter = makeFakeAdapter({ mode: "permission" }, 5000);
    const result = await adapter.invoke(makeInvocation());
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("permission");
    expect(result.error).toContain("permission denied");
  });

  it("non-zero exit is classified as execution", async () => {
    const adapter = makeFakeAdapter({ mode: "exit-nonzero", exit_code: "3" }, 5000);
    const result = await adapter.invoke(makeInvocation());
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("execution");
    expect(result.error).toContain("boom");
  });

  it("timeout is classified as timeout and resolves once", async () => {
    // "timeout" mode hangs forever; the adapter must kill it and resolve.
    const adapter = makeFakeAdapter({ mode: "timeout" }, 150);
    const start = Date.now();
    const result = await adapter.invoke(
      makeInvocation({ context: { ...makeInvocation().context, timeoutMs: 150 } }),
    );
    const elapsed = Date.now() - start;
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("timeout");
    expect(result.error).toContain("timed out");
    // Must resolve on the adapter timeout, not wait for the SIGKILL grace period.
    expect(elapsed).toBeLessThan(1000);
  });

  it("cancellation resolves as cancelled", async () => {
    // "success" with a delay keeps the process alive long enough to abort.
    const adapter = makeFakeAdapter(
      { mode: "success", delay_ms: "500", output: "never seen" },
      5000,
    );
    const controller = new AbortController();
    const promise = adapter.invoke({ ...makeInvocation(), abortSignal: controller.signal });
    setTimeout(() => controller.abort(), 50);
    const result = await promise;
    expect(result.success).toBe(false);
    expect(result.errorType).toBe("cancelled");
    expect(result.error).toBe("Execution cancelled");
  });

  it("duplicate completion is prevented (settled guard)", async () => {
    // Abort then the process also exits: exactly one resolution must win.
    const adapter = makeFakeAdapter({ mode: "success", delay_ms: "200", output: "ok" }, 5000);
    const controller = new AbortController();
    const promise = adapter.invoke({ ...makeInvocation(), abortSignal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const result = await promise;
    expect(result.errorType).toBe("cancelled");
  });

  // --- Environment leakage prevention ---

  it("does not leak server process environment into the child", async () => {
    const secretName = "ROSE_TEST_SECRET";
    const apiKeyName = "ROSE_TEST_API_KEY";
    process.env[secretName] = "do-not-leak-secret";
    process.env[apiKeyName] = "do-not-leak-key";

    try {
      const adapter = makeFakeAdapter({ mode: "success", echo_env: "1" }, 5000);
      const result = await adapter.invoke(makeInvocation());
      expect(result.success).toBe(true);
      const lines = (result.output || "").split("\n");

      expect(lines.some((l) => l.startsWith(`${secretName}=`))).toBe(false);
      expect(lines.some((l) => l.startsWith(`${apiKeyName}=`))).toBe(false);
      // The allowlisted non-interactive flag must be present.
      expect(lines.some((l) => l.startsWith("CLAUDE_CODE_NON_INTERACTIVE=1"))).toBe(true);
      // Minimal env: only a handful of allowlisted variables.
      expect(lines.length).toBeLessThan(25);
    } finally {
      delete process.env[secretName];
      delete process.env[apiKeyName];
    }
  });

  // --- checkAvailability (installation-only) ---

  it("checkAvailability reports available when --version exits 0", async () => {
    const adapter = makeFakeAdapter({ mode: "success", version: "2.1.336" }, 5000);
    const availability = await adapter.checkAvailability();
    expect(availability.available).toBe(true);
    expect(availability.version).toBe("2.1.336");
  });

  it("checkAvailability reports unavailable for a missing CLI", async () => {
    const adapter = new ClaudeCodeRuntimeAdapter(
      path.join(FIXTURE_DIR, "does-not-exist.exe"),
      [],
      5000,
    );
    const availability = await adapter.checkAvailability();
    expect(availability.available).toBe(false);
    expect(availability.error).toContain("not found");
  });

  // --- verifyUsability (auth + prompt execution) ---

  it("verifyUsability returns usable when prompt execution succeeds", async () => {
    const adapter = makeFakeAdapter({ mode: "success" }, 5000);
    const result = await adapter.verifyUsability();
    expect(result.usable).toBe(true);
  });

  it("verifyUsability reports auth failure", async () => {
    const adapter = makeFakeAdapter({ mode: "auth" }, 5000);
    const result = await adapter.verifyUsability();
    expect(result.usable).toBe(false);
    expect(result.errorType).toBe("auth");
  });

  it("verifyUsability reports unavailable for a missing CLI", async () => {
    const adapter = new ClaudeCodeRuntimeAdapter(
      path.join(FIXTURE_DIR, "does-not-exist.exe"),
      [],
      5000,
    );
    const result = await adapter.verifyUsability();
    expect(result.usable).toBe(false);
    expect(result.errorType).toBe("unavailable");
  });

  it("verifyUsability reports timeout when the prompt hangs", async () => {
    const adapter = makeFakeAdapter({ mode: "timeout" }, 150);
    const result = await adapter.verifyUsability({ timeoutMs: 150 });
    expect(result.usable).toBe(false);
    expect(result.errorType).toBe("timeout");
  });

  // --- isUsable combines availability + usability ---

  it("isUsable returns usable when both availability and usability pass", async () => {
    const adapter = makeFakeAdapter({ mode: "success", version: "2.1.336" }, 5000);
    const result = await adapter.isUsable();
    expect(result.usable).toBe(true);
    expect(result.available).toBe(true);
    expect(result.version).toBe("2.1.336");
  });

  it("isUsable returns unavailable when the CLI is missing", async () => {
    const adapter = new ClaudeCodeRuntimeAdapter(
      path.join(FIXTURE_DIR, "does-not-exist.exe"),
      [],
      5000,
    );
    const result = await adapter.isUsable();
    expect(result.usable).toBe(false);
    expect(result.available).toBe(false);
    expect(result.errorType).toBe("unavailable");
  });
});
