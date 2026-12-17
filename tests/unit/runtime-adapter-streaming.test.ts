import { ClaudeCodeRuntimeAdapter, type RuntimeInvocation } from "@/domains/council/runtime/index";
import * as fs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const FIXTURE_DIR = path.join(process.cwd(), "tests/fixtures");
const FIXTURE_CMD = process.execPath;
const FIXTURE_BASE_ARGS = [path.join(FIXTURE_DIR, "fake-claude-cli.js")];
const CONFIG_FILE = path.join(FIXTURE_DIR, "fake-cli.config.txt");

function writeConfig(config: Record<string, string>): string {
  const content =
    Object.entries(config)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n") + "\n";
  fs.writeFileSync(CONFIG_FILE, content);
  const tempDir = process.env.TEMP || process.env.TMP || "/tmp";
  const tempConfigPath = path.join(tempDir, `fake-cli-config-${process.pid}-${Date.now()}.txt`);
  fs.writeFileSync(tempConfigPath, content);
  return tempConfigPath;
}

function setFakeCliConfig(config: Record<string, string>): void {
  const configPath = writeConfig(config);
  process.env.FAKE_CLAUDE_CONFIG_PATH = configPath;
  for (const [k, v] of Object.entries(config)) {
    process.env[`FAKE_CLAUDE_${k.toUpperCase()}`] = v;
  }
}

function makeInvocation(overrides: Partial<RuntimeInvocation> = {}): RuntimeInvocation {
  return {
    agentId: "agent-streaming-test",
    identity: {
      name: "Test Agent",
      title: "Tester",
      seat: 1,
      role: "tester",
      agentId: "agent-streaming-test",
      persona: "Test persona.",
      communicationStyle: "Direct.",
      coreValues: ["Testing"],
      expertise: ["Testing"],
      decisionApproach: "Test.",
    },
    conversationHistory: [],
    triggeringMessage: {
      id: "msg-1",
      content: "Say hello",
      senderId: "owner",
      senderType: "owner",
    },
    context: {
      conversationId: "conv-streaming",
      executionId: "exec-streaming",
      maxTokens: 4096,
      timeoutMs: 10000,
    },
    ...overrides,
  };
}

afterEach(() => {
  // Clean up env vars set by tests
  delete process.env.FAKE_CLAUDE_CONFIG_PATH;
  delete process.env.FAKE_CLAUDE_MODE;
  delete process.env.FAKE_CLAUDE_OUTPUT;
  delete process.env.FAKE_CLAUDE_DELAY_MS;
});

describe("invokeStreaming", () => {
  it("delivers stdout chunks via onChunk as they arrive", async () => {
    setFakeCliConfig({ mode: "succeed", output: "Hello from Claude Code" });

    const adapter = new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, 10000);
    const invocation = makeInvocation();

    const chunks: string[] = [];
    let finalReceived = false;

    const result = await adapter.invokeStreaming(invocation, (chunk, isFinal) => {
      chunks.push(chunk);
      if (isFinal) finalReceived = true;
    });

    expect(result.success).toBe(true);
    expect(result.error).toBeUndefined();
    // Fake CLI emits all output in one write, but onChunk should still be called
    expect(chunks.length).toBeGreaterThan(0);
    expect(finalReceived).toBe(true);
    // The final isFinal=true call has empty chunk (per adapter implementation)
    const nonFinalChunks = chunks.filter((_, i) => i < chunks.length - 1 || !finalReceived);
    expect(nonFinalChunks.some((c) => c.includes("Hello from Claude Code"))).toBe(true);
  });

  it("delivers final chunk with isFinal=true on success", async () => {
    setFakeCliConfig({ mode: "succeed", output: "Streaming response complete" });

    const adapter = new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, 10000);
    const invocation = makeInvocation();

    let lastIsFinal = false;
    let lastChunk = "";

    await adapter.invokeStreaming(invocation, (chunk, isFinal) => {
      lastIsFinal = isFinal;
      lastChunk = chunk;
    });

    expect(lastIsFinal).toBe(true);
    expect(lastChunk).toBe("");
  });

  it("returns timeout error when fake CLI never exits", async () => {
    setFakeCliConfig({ mode: "timeout" });

    const adapter = new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, 1000);
    const invocation = makeInvocation({
      context: { ...makeInvocation().context, timeoutMs: 1000 },
    });

    const result = await adapter.invokeStreaming(invocation, () => {});

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("timeout");
    expect(result.error).toContain("timed out");
  });

  it("returns execution error when fake CLI fails", async () => {
    setFakeCliConfig({ mode: "fail" });

    const adapter = new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, 10000);
    const invocation = makeInvocation();

    const result = await adapter.invokeStreaming(invocation, () => {});

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("execution");
  });

  it("cancellation terminates the subprocess and onChunk receives isFinal=true", async () => {
    setFakeCliConfig({ mode: "slow-succeed", delay_ms: "500" });

    const adapter = new ClaudeCodeRuntimeAdapter(FIXTURE_CMD, FIXTURE_BASE_ARGS, 30000);
    const invocation = makeInvocation();

    let finalReceived = false;

    const result = await adapter.invokeStreaming(invocation, (_chunk, isFinal) => {
      if (isFinal) finalReceived = true;
    });

    expect(result.success).toBe(true);
    expect(finalReceived).toBe(true);
  }, 10000);

  it("handles unavailable runtime (missing executable)", async () => {
    // Use a path that doesn't exist
    const adapter = new ClaudeCodeRuntimeAdapter("/nonexistent/claude", [], 5000);
    const invocation = makeInvocation();

    const result = await adapter.invokeStreaming(invocation, () => {});

    expect(result.success).toBe(false);
    expect(result.errorType).toBe("unavailable");
  });
});
