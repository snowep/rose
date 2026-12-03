import { ClaudeCodeRuntimeAdapter, type RuntimeInvocation } from "@/domains/council/runtimeAdapter";
import { describe, expect, it } from "vitest";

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
  it("constructs with defaults", () => {
    const adapter = new ClaudeCodeRuntimeAdapter();
    expect(adapter).toBeDefined();
  });

  it("accepts custom path and timeout", () => {
    const adapter = new ClaudeCodeRuntimeAdapter("claude-custom", 5000);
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
});
