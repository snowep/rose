import { db } from "@/db";
import {
  conversations,
  councilMembers,
  councilSeats,
  discussions,
  executions,
  messages,
  systemState,
} from "@/db/schema";
import { COUNCIL_IDENTITIES } from "@/domains/council/identities";
import { CouncilOrchestrationEngine, OrchestrationConfig } from "@/domains/council/orchestration";
import { type RuntimeResult } from "@/domains/council/runtime/claude-code-adapter";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Seed test database with council seats and members before tests run.
// Uses upsert (ON CONFLICT) for idempotency when tests run in parallel.
async function seedTestDb(): Promise<void> {
  // Create seats with upsert to handle parallel test runners
  for (let i = 1; i <= 11; i++) {
    const isPermanent = i <= 4;
    const role = i <= 4 ? "permanent-founder" : "at-large";
    const now = new Date();
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent,
        role,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  // Clear any existing council members first (in case of leftover data from dev DB)
  await db.delete(councilMembers).run();

  // Permanent founders: Seats 1-4 (all equal, no chair)
  const founders = [
    { seat: 1, agentId: "agent-steve-jobs", role: "permanent-founder" as const },
    { seat: 2, agentId: "agent-virgil-abloh", role: "permanent-founder" as const },
    { seat: 3, agentId: "agent-shawn-stussy", role: "permanent-founder" as const },
    { seat: 4, agentId: "agent-kwon-ji-yong", role: "permanent-founder" as const },
  ];

  for (const member of founders) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: member.seat,
        role: member.role,
        agentId: member.agentId,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .run();
  }

  // Seats 5-11 are vacant - no replaceable members
  // (Will be filled through governance process)
}

// Deterministic fake runtime for testing: emits a response based on the identity
// and message content, without invoking real Claude Code.
class FakeRuntime {
  async invoke(invocation: {
    agentId: string;
    identity: { name: string; seat: number };
    conversationHistory: Array<{ senderId: string; senderType: string; content: string }>;
    triggeringMessage: { content: string; senderId: string; senderType: string };
    context: { conversationId: string; executionId: string };
  }): Promise<RuntimeResult> {
    const { identity, triggeringMessage } = invocation;
    const lastContent = triggeringMessage.content.trim().toLowerCase();

    // Deterministic response based on the message content and identity
    let response: string;
    if (lastContent.includes("hello") || lastContent.includes("hi")) {
      response = `[${identity.name}] Greetings. Ready to contribute.`;
    } else if (lastContent.includes("decision") || lastContent.includes("decide")) {
      response = `[${identity.name}] I've reviewed the options and recommend proceeding.`;
    } else if (lastContent.includes("help") || lastContent.includes("assist")) {
      response = `[${identity.name}] I can help with that. What's the priority?`;
    } else {
      response = `[${identity.name}] Response to: "${triggeringMessage.content.split(".")[0]}."`;
    }

    return {
      success: true,
      output: response,
      durationMs: 50, // Fast deterministic response for tests
    };
  }
}

describe("Orchestration integration with fake runtime", () => {
  let engine: CouncilOrchestrationEngine;
  const fakeRuntime =
    new FakeRuntime() as unknown as import("@/domains/council/runtime/claude-code-adapter").ClaudeCodeRuntimeAdapter;

  beforeAll(async () => {
    // Seed test database
    await seedTestDb();

    engine = new CouncilOrchestrationEngine(
      { maxTurns: 10, defaultTimeoutMs: 5000 } as OrchestrationConfig,
      fakeRuntime,
    );
  });

  afterAll(() => {
    // Clean up test data using .run() for better-sqlite3
    db.delete(executions).run();
    db.delete(messages).run();
    db.delete(discussions).run();
    db.delete(conversations).run();
    db.delete(councilMembers).run();
  });

  describe("direct conversation lifecycle", () => {
    it("creates direct conversation with owner and council member participants", async () => {
      const conversation = await engine.createDirectConversation(
        "owner-principal",
        4, // Kwon Ji-yong (G-Dragon)
        "Hello G-Dragon, I'd like your perspective on a design decision.",
      );

      expect(conversation.id).toBeDefined();
      expect(conversation.type).toBe("direct");
      expect(conversation.ownerId).toBe("owner-principal");

      const participants = await engine.getConversationParticipants(conversation.id);
      expect(participants).toHaveLength(2);
      expect(
        participants.find((p) => p.actorType === "owner" && p.actorId === "owner-principal"),
      ).toBeDefined();
      expect(
        participants.find(
          (p) => p.actorType === "council_member" && p.actorId === "agent-kwon-ji-yong",
        ),
      ).toBeDefined();

      // Cleanup
      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("dispatches real execution from owner message to council member", async () => {
      // Create conversation with initial message
      const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);

      // Add owner message
      const ownerMessage = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "What's the best way to structure the agent delegation?",
        messageType: "text",
      });

      // Get seat 4 member ID using .get() for single result
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 4))
        .limit(1)
        .all();
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      // Get seat 4 identity for assertion
      const seat4Member = COUNCIL_IDENTITIES.find((i) => i.seat === 4);

      // Dispatch execution
      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: ownerMessage.id,
      });

      expect(execution.status).toBe("queued");

      // Wait for completion via polling
      let retries = 0;
      while (execution.status === "queued" && retries < 10) {
        await new Promise((r) => setTimeout(r, 100));
        const updated = await engine.getExecutionById(execution.executionId);
        if (!updated) break;
        if (updated.status !== "queued") {
          Object.assign(execution, updated);
          break;
        }
        retries++;
      }

      expect(execution.status).toBe("completed");
      expect(execution.outputMessageId).toBeDefined();

      // Verify response message was created
      const responseMsg = await engine.getConversationMessages(conversation.id);
      const ownerMsgs = responseMsg.filter((m) => m.senderId === "owner-principal");
      const memberMsgs = responseMsg.filter((m) => m.senderType === "council_member");
      expect(ownerMsgs).toHaveLength(1);
      expect(memberMsgs).toHaveLength(1);
      // Member should respond in their own voice (contains their identity name)
      expect(memberMsgs[0]?.content).toMatch(
        new RegExp(seat4Member?.name?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") || "Kwon Ji-yong"),
      );

      // Cleanup
      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("council-wide discussion", () => {
    it("creates council-wide conversation with all occupied members", async () => {
      const conversation = await engine.createCouncilWideConversation(
        "owner-principal",
        "Budget Allocation Q4",
        undefined,
      );

      expect(conversation.type).toBe("council-wide");

      const participants = await engine.getConversationParticipants(conversation.id);
      const occupiedCount = COUNCIL_IDENTITIES.filter((i) => i.seat >= 1 && i.seat <= 4).length;
      expect(participants.filter((p) => p.actorType === "council_member")).toHaveLength(
        occupiedCount,
      );

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("starts discussion and advances through turns", async () => {
      const conversation = await engine.createCouncilWideConversation(
        "owner-principal",
        "Design Review",
        "Let's review the new UI component architecture.",
      );

      // Start the discussion
      const state = await engine.startDiscussion(conversation.id, 3); // 3 turns max
      expect(state.status).toBe("running");
      expect(state.currentTurn).toBe(0);
      expect(state.maxTurns).toBe(3);

      // Wait for turn processing (fake runtime is fast)
      await new Promise((r) => setTimeout(r, 200));

      // Check discussion advanced
      const updatedState = await engine.getDiscussionState(conversation.id);
      expect(updatedState?.currentTurn).toBeGreaterThanOrEqual(1);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("duplicate dispatch prevention", () => {
    it("returns existing execution for same member+message", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);

      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "Test message for duplicate check",
        messageType: "text",
      });

      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 4))
        .limit(1)
        .all();
      const memberId = memberRows[0]?.id;

      // First dispatch
      const exec1 = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      });
      expect(exec1.status).toBe("queued");

      // Duplicate dispatch should return same execution record
      const exec2 = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      });
      expect(exec2.executionId).toBe(exec1.executionId);

      // Wait for completion
      await new Promise((r) => setTimeout(r, 500));

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("restart persistence", () => {
    it("preserves conversation and execution state after engine restart", async () => {
      // Create conversation with a member response already persisted
      const conversation = await engine.createDirectConversation("owner-principal", 2, undefined);

      await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "Initial question",
        messageType: "text",
      });

      // Create a new engine instance (simulating restart)
      const newEngine = new CouncilOrchestrationEngine({}, fakeRuntime);

      // Verify state is read from DB
      const restored = await newEngine.getConversationById(conversation.id);
      expect(restored).not.toBeNull();
      expect(restored?.type).toBe("direct");

      const msgs = await newEngine.getConversationMessages(conversation.id);
      expect(msgs).toHaveLength(1);
      expect(msgs[0]?.content).toBe("Initial question");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("cancellation", () => {
    it("marks execution as cancelled", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 3, undefined);

      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "Message to cancel",
        messageType: "text",
      });

      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 3))
        .limit(1)
        .all();
      const memberId = memberRows[0]?.id;

      const exec = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
        timeoutMs: 30000, // 30s timeout
      });

      // Cancel before completion
      await engine.cancelExecution(exec.executionId);

      const cancelled = await engine.getExecutionById(exec.executionId);
      expect(cancelled?.status).toBe("cancelled");

      // Wait for any pending async work to settle
      await new Promise((r) => setTimeout(r, 100));

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("startup recovery lifecycle", () => {
    it("resets recovery flag when discussion starts, allowing recovery on subsequent restarts", async () => {
      // Create a council-wide conversation
      const conversation = await engine.createCouncilWideConversation(
        "owner-principal",
        "Recovery Test",
        "Let's test recovery lifecycle",
      );

      // Start a discussion
      const state = await engine.startDiscussion(conversation.id, 3);
      expect(state.status).toBe("running");

      // Verify recovery flag is reset (flag should be "false" when discussion is running)
      const flagRow = await db
        .select()
        .from(systemState)
        .where(eq(systemState.key, "startup_recovery_done"))
        .limit(1);
      const flag = flagRow[0];
      expect(flag?.value).toBe("false");

      // Simulate discussion completing
      await engine.cancelDiscussion(conversation.id);

      // After discussion ends, recovery flag should be "true" again (allowing recovery if needed)
      const flagAfterCancel = await db
        .select()
        .from(systemState)
        .where(eq(systemState.key, "startup_recovery_done"))
        .limit(1);
      const flagAfter = flagAfterCancel[0];
      expect(flagAfter?.value).toBe("true");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("runs recovery once per process and returns cached result on repeat calls", async () => {
      // First call runs recovery
      const recovery1 = await engine.startupRecovery();
      expect(Array.isArray(recovery1)).toBe(true);

      // Second call returns the same cached promise without re-running
      const recovery2 = await engine.startupRecovery();
      expect(recovery2).toBe(recovery1);
    });

    it("retries recovery after its first attempt rejects", async () => {
      // Isolate module state so startupRecoveryPromise starts fresh.
      vi.resetModules();
      const { startupRecovery: freshStartupRecovery } =
        await import("@/domains/council/orchestration-discussions");

      const rejectThenResolve = vi
        .fn<() => Promise<string[]>>()
        .mockRejectedValueOnce(new Error("transient db error"))
        .mockResolvedValueOnce([]);

      // First call rejects (transient DB error)
      await expect(freshStartupRecovery(rejectThenResolve)).rejects.toThrow("transient db error");

      // Guard is reset: recovery can be retried
      const recovery = await freshStartupRecovery(rejectThenResolve);
      expect(recovery).toEqual([]);
      expect(rejectThenResolve).toHaveBeenCalledTimes(2);
    });

    it("recovers an interrupted discussion after a genuine process restart", async () => {
      // Simulate: App starts first time, runs recovery, sets flag to true
      const recovery1 = await engine.startupRecovery();
      expect(Array.isArray(recovery1)).toBe(true);

      // Then a discussion starts and is interrupted (crash simulation)
      const conversation = await engine.createCouncilWideConversation(
        "owner-principal",
        "Interrupted Discussion",
        "Test discussion for recovery",
      );

      await engine.startDiscussion(conversation.id, 5);

      // Verify flag is reset to false
      const flagDuringDiscussion = await db
        .select()
        .from(systemState)
        .where(eq(systemState.key, "startup_recovery_done"))
        .limit(1);
      expect(flagDuringDiscussion[0]?.value).toBe("false");

      // Simulate app crash during discussion by NOT calling cancelDiscussion.
      // Simulate a genuine process restart: fresh module state via module reset.
      vi.resetModules();
      const { startupRecovery: freshStartupRecovery } =
        await import("@/domains/council/orchestration-discussions");
      const recovery2 = await freshStartupRecovery();

      // Recovery should find the running discussion and resume it
      expect(Array.isArray(recovery2)).toBe(true);
      expect(recovery2.length).toBeGreaterThanOrEqual(1);
      expect(recovery2).toContain(conversation.id);

      // Verify discussion state was resumed
      const state = await engine.getDiscussionState(conversation.id);
      expect(state?.status).toBe("running");

      // Cleanup
      await engine.cancelDiscussion(conversation.id);
      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("execution record contract", () => {
    it("returns a queued record with retryCount, maxRetries, timeoutMs and timestamps", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "record contract check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 4))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      });

      expect(execution.status).toBe("queued");
      expect(execution.retryCount).toBe(0);
      expect(execution.maxRetries).toBe(3);
      expect(execution.timeoutMs).toBe(5000);
      expect(execution.createdAt).toBeInstanceOf(Date);
      expect(execution.updatedAt).toBeInstanceOf(Date);
      expect(execution.errorType).toBeUndefined();

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("atomic duplicate prevention", () => {
    it("dispatches exactly one execution for concurrent identical requests", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "concurrent dispatch check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 4))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const input = {
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      };
      const results = await Promise.all(
        Array.from({ length: 8 }, () => engine.startExecutionFromMessage(input)),
      );
      const firstId = results[0]!.executionId;
      expect(results.every((r) => r.executionId === firstId)).toBe(true);
      expect(results.every((r) => r.status === "queued")).toBe(true);

      // Database-level guarantee: exactly one row for this member + message.
      const rows = await db
        .select()
        .from(executions)
        .where(and(eq(executions.memberId, memberId!), eq(executions.triggeringMessageId, msg.id)));
      expect(rows).toHaveLength(1);

      // The single invocation completes; awaitExecution surfaces the final state.
      const completed = await engine.awaitExecution(firstId, { timeoutMs: 10000 });
      expect(completed.status).toBe("completed");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("allows a fresh execution after the previous one reached a terminal state", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 3, undefined);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "retry after terminal check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 3))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const input = {
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      };
      const first = await engine.startExecutionFromMessage(input);
      const firstFinal = await engine.awaitExecution(first.executionId, {
        timeoutMs: 10000,
      });
      expect(firstFinal.status).toBe("completed");

      // Partial unique index only covers queued/running rows, so a retry is allowed.
      const second = await engine.startExecutionFromMessage(input);
      expect(second.executionId).not.toBe(first.executionId);
      const allRows = await db
        .select()
        .from(executions)
        .where(and(eq(executions.memberId, memberId!), eq(executions.triggeringMessageId, msg.id)));
      expect(allRows).toHaveLength(2);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("awaitExecution", () => {
    it("resolves with the final record once the runtime finishes", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 2, undefined);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "await completion check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 2))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      });

      const final = await engine.awaitExecution(execution.executionId, {
        timeoutMs: 10000,
      });
      expect(final.executionId).toBe(execution.executionId);
      expect(final.status).toBe("completed");
      expect(final.outputMessageId).toBeDefined();

      const responseMessages = await engine.getConversationMessages(conversation.id);
      expect(responseMessages.filter((m) => m.senderType === "council_member")).toHaveLength(1);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("rejects with a timeout when the execution does not complete in time", async () => {
      // A runtime that never resolves exercises the awaitExecution timeout.
      const hangingRuntime = {
        invoke: () => new Promise(() => {}),
      } as unknown as import("@/domains/council/runtime/claude-code-adapter").ClaudeCodeRuntimeAdapter;
      const localEngine = new CouncilOrchestrationEngine(
        { defaultTimeoutMs: 5000 } as OrchestrationConfig,
        hangingRuntime,
      );

      const conversation = await localEngine.createDirectConversation(
        "owner-principal",
        1,
        undefined,
      );
      const msg = await localEngine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "timeout check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 1))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const execution = await localEngine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
        timeoutMs: 50,
      });

      await expect(
        localEngine.awaitExecution(execution.executionId, { timeoutMs: 100 }),
      ).rejects.toThrow(/did not complete in time/);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("cancelExecution access control", () => {
    it("rejects cancellation of an execution in a closed conversation", async () => {
      const conversation = await engine.createDirectConversation("owner-principal", 3, undefined);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: "owner-principal",
        senderType: "owner",
        content: "cancel access check",
        messageType: "text",
      });
      const memberRows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.seat, 3))
        .limit(1);
      const memberId = memberRows[0]?.id;
      expect(memberId).toBeDefined();

      const exec = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId: memberId!,
        triggeringMessageId: msg.id,
      });

      await db
        .update(conversations)
        .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
        .where(eq(conversations.id, conversation.id))
        .run();

      await expect(engine.cancelExecution(exec.executionId)).rejects.toThrow(/closed conversation/);

      // The execution is left untouched (not cancelled).
      const untouched = await engine.getExecutionById(exec.executionId);
      expect(untouched?.status).not.toBe("cancelled");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("throws when the execution does not exist", async () => {
      await expect(engine.cancelExecution("00000000-0000-0000-0000-000000000000")).rejects.toThrow(
        /not found/,
      );
    });
  });
});

// ---------------------------------------------------------------------------
// Separate suite: a failing runtime exercises errorType persistence and the
// terminal-state escape hatch of the partial unique index.
// ---------------------------------------------------------------------------
describe("Orchestration errorType persistence with failing runtime", () => {
  let engine: CouncilOrchestrationEngine;

  // Fails every invocation with a structured errorType, without involving
  // the real Claude Code runtime.
  class FailingFakeRuntime {
    async invoke(): Promise<RuntimeResult> {
      return {
        success: false,
        error: "boom",
        errorType: "timeout",
        durationMs: 5,
      };
    }
  }

  const failRuntime =
    new FailingFakeRuntime() as unknown as import("@/domains/council/runtime/claude-code-adapter").ClaudeCodeRuntimeAdapter;

  beforeAll(async () => {
    await seedTestDb();
    engine = new CouncilOrchestrationEngine(
      { maxTurns: 10, defaultTimeoutMs: 5000 } as OrchestrationConfig,
      failRuntime,
    );
  });

  afterAll(() => {
    db.delete(executions).run();
    db.delete(messages).run();
    db.delete(discussions).run();
    db.delete(conversations).run();
    db.delete(councilMembers).run();
  });

  it("persists errorType on failure instead of parsing errorMessage", async () => {
    const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);
    const msg = await engine.addMessage({
      conversationId: conversation.id,
      senderId: "owner-principal",
      senderType: "owner",
      content: "errorType check",
      messageType: "text",
    });
    const memberRows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, 4))
      .limit(1);
    const memberId = memberRows[0]?.id;
    expect(memberId).toBeDefined();

    const execution = await engine.startExecutionFromMessage({
      conversationId: conversation.id,
      memberId: memberId!,
      triggeringMessageId: msg.id,
    });
    expect(execution.status).toBe("queued");

    const final = await engine.awaitExecution(execution.executionId, {
      timeoutMs: 10000,
    });
    expect(final.status).toBe("failed");
    expect(final.errorType).toBe("timeout");
    expect(final.errorMessage).toBe("[Execution failed: timeout] boom");
    // No internal IDs leak into the persisted or returned error text.
    expect(final.errorMessage).not.toContain("agent");
    expect(final.errorMessage).not.toContain("seat");
    expect(final.errorMessage).not.toContain(memberId);

    const byId = await engine.getExecutionById(execution.executionId);
    expect(byId?.errorType).toBe("timeout");
    expect(byId?.retryCount).toBe(0);
    expect(byId?.maxRetries).toBe(3);
    expect(byId?.createdAt).toBeInstanceOf(Date);

    db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
  });

  it("allows a new execution for the same member+message after a failure", async () => {
    const conversation = await engine.createDirectConversation("owner-principal", 4, undefined);
    const msg = await engine.addMessage({
      conversationId: conversation.id,
      senderId: "owner-principal",
      senderType: "owner",
      content: "retry after failure check",
      messageType: "text",
    });
    const memberRows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, 4))
      .limit(1);
    const memberId = memberRows[0]?.id;
    expect(memberId).toBeDefined();

    const input = {
      conversationId: conversation.id,
      memberId: memberId!,
      triggeringMessageId: msg.id,
    };
    const first = await engine.startExecutionFromMessage(input);
    await engine.awaitExecution(first.executionId, { timeoutMs: 10000 });
    expect((await engine.getExecutionById(first.executionId))?.status).toBe("failed");

    const second = await engine.startExecutionFromMessage(input);
    expect(second.executionId).not.toBe(first.executionId);
    const allRows = await db
      .select()
      .from(executions)
      .where(and(eq(executions.memberId, memberId!), eq(executions.triggeringMessageId, msg.id)));
    expect(allRows).toHaveLength(2);

    db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
  });
});
