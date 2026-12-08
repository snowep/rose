import { db } from "@/db";
import {
  conversationParticipants,
  conversations,
  councilMembers,
  councilSeats,
  discussions,
  executions,
  messages,
  systemState,
} from "@/db/schema";
import type { ExecutionRecord } from "@/domains/council/orchestration";
import { CouncilOrchestrationEngine } from "@/domains/council/orchestration";
import { ClaudeCodeRuntimeAdapter } from "@/domains/council/runtime/index";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const OWNER_ID = "owner-principal";
const CALL_LOG = path.resolve(
  process.cwd(),
  ".test-db",
  `fake-claude-${process.env.VITEST_WORKER_ID ?? "single"}.log`,
);

// Fixtures dir contains the `claude.cmd` shim the adapter spawns; prepend to
// PATH so `spawn("claude", ...)` resolves the fake CLI fixture.
const FIXTURE_DIR = path.resolve(process.cwd(), "tests", "fixtures");

function resetCallLog(): void {
  try {
    rmSync(CALL_LOG, { force: true });
  } catch {
    // ignore
  }
}

function setMode(mode: string, delayMs = 0): void {
  installSpawnMock(mode, delayMs);
}

function makeEngine(timeoutMs = 5000): CouncilOrchestrationEngine {
  return new CouncilOrchestrationEngine(
    { maxTurns: 10, defaultTimeoutMs: timeoutMs },
    new ClaudeCodeRuntimeAdapter("claude", [], timeoutMs),
  );
}

async function seedDb(): Promise<void> {
  for (let i = 1; i <= 11; i++) {
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent: i <= 4,
        role: i <= 4 ? ("permanent-founder" as const) : ("at-large" as const),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .run();
  }

  const founders = [
    { seat: 1, agentId: "agent-steve-jobs" },
    { seat: 2, agentId: "agent-virgil-abloh" },
    { seat: 3, agentId: "agent-shawn-stussy" },
    { seat: 4, agentId: "agent-kwon-ji-yong" },
  ];
  for (const member of founders) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: member.seat,
        role: "permanent-founder",
        agentId: member.agentId,
        active: true,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .run();
  }
}

async function cleanupDb(): Promise<void> {
  db.delete(executions).run();
  db.delete(messages).run();
  db.delete(discussions).run();
  db.delete(conversationParticipants).run();
  db.delete(conversations).run();
  db.delete(councilMembers).run();
  db.delete(councilSeats).run();
  db.delete(systemState).run();
}

async function getMemberId(seat: number): Promise<string> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.seat, seat))
    .limit(1)
    .all();
  const member = rows[0];
  if (!member) throw new Error(`No council member at seat ${seat}`);
  return member.id;
}

async function waitForExecution(
  engine: CouncilOrchestrationEngine,
  executionId: string,
  expectedStatuses: Array<ExecutionRecord["status"]>,
  timeoutMs = 5000,
): Promise<ExecutionRecord | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const record = await engine.getExecutionById(executionId);
    if (record && expectedStatuses.includes(record.status)) {
      return record;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return engine.getExecutionById(executionId);
}

async function waitForStatus(
  engine: CouncilOrchestrationEngine,
  executionId: string,
  status: ExecutionRecord["status"],
  timeoutMs = 2000,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const record = await engine.getExecutionById(executionId);
    if (record?.status === status) return true;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  return false;
}

vi.mock("node:child_process", (importActual) => {
  const actual = importActual as unknown as typeof import("node:child_process");
  return { ...actual, spawn: vi.fn() };
});

import { spawn } from "node:child_process";
const spawnMock = vi.mocked(spawn);

let spawnCalls: Array<{ cmd: string; args: string[]; env: Record<string, string> }> = [];
let currentMode = "succeed";
let currentDelay = 0;

function makeMockChild(mode: string, prompt: string, delayMs: number): any {
  const emitter: Record<string, Array<(...args: unknown[]) => void>> = {};
  let resolved = false;
  function on(ev: string, cb: (...args: unknown[]) => void) {
    (emitter[ev] ??= []).push(cb);
  }
  function emit(ev: string, ...args: unknown[]) {
    for (const cb of emitter[ev] ?? []) cb(...args);
  }
  const kill = (sig?: string) => {
    setTimeout(() => {
      emit("close", null, sig);
      resolved = true;
    }, 0);
  };
  const child: any = {
    killed: false,
    stdout: { on },
    stderr: { on },
    on,
    kill,
    stdin: { end: () => {} },
  };
  const stdoutWrite = (data: string) => emit("data", Buffer.from(data));
  const stderrWrite = (data: string) => emit("data", Buffer.from(data));
  setTimeout(() => {
    if (resolved) return;
    if (mode === "timeout") return;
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
    stdoutWrite(`fake-claude response: ${prompt}\n`);
    emit("close", 0);
  }, delayMs);
  return child;
}

function installSpawnMock(mode = "succeed", delayMs = 0) {
  currentMode = mode;
  currentDelay = delayMs;
  spawnCalls = [];
  spawnMock.mockImplementation(((cmd: string, args: string[], opts?: any) => {
    spawnCalls.push({
      cmd,
      args: args ?? [],
      env: (opts?.env ?? process.env) as Record<string, string>,
    });
    const promptIdx = (args ?? []).indexOf("-p");
    const prompt = promptIdx >= 0 ? (args as string[]).slice(promptIdx + 1).join(" ") : "";
    return makeMockChild(currentMode, prompt, currentDelay);
  }) as any);
}

let originalPath: string | undefined;
beforeAll(() => {
  originalPath = process.env.PATH;
  process.env.PATH = `${FIXTURE_DIR}${path.delimiter}${process.env.PATH ?? ""}`;
});

afterAll(() => {
  if (originalPath !== undefined) {
    process.env.PATH = originalPath;
  }
});

describe("Orchestration lifecycle with fake Claude Code CLI", () => {
  let engine: CouncilOrchestrationEngine;

  beforeAll(async () => {
    await seedDb();
    installSpawnMock("succeed");
    engine = makeEngine();
  });

  beforeEach(() => {
    installSpawnMock("succeed");
  });

  afterEach(() => {
    installSpawnMock("succeed");
    resetCallLog();
  });

  afterAll(async () => {
    await cleanupDb();
  });

  describe("execution through fake CLI", () => {
    it("runs a direct-message execution end-to-end and persists the response", async () => {
      setMode("succeed");
      resetCallLog();

      const conversation = await engine.createDirectConversation(
        OWNER_ID,
        4,
        "What should our Q1 focus be?",
      );
      const memberId = await getMemberId(4);

      const execution = await engine.dispatchResponse(conversation.id, memberId);
      expect(execution.status).toBe("queued");

      const record = await waitForExecution(engine, execution.executionId, ["completed", "failed"]);
      expect(record).not.toBeNull();
      expect(record?.status).toBe("completed");
      expect(record?.outputMessageId).toBeDefined();
      expect(record?.durationMs).toBeGreaterThanOrEqual(0);

      // The fake CLI response was persisted as a council_member message.
      const msgs = await engine.getConversationMessages(conversation.id);
      const memberMsgs = msgs.filter((m) => m.senderType === "council_member");
      expect(memberMsgs).toHaveLength(1);
      expect(memberMsgs[0]?.content).toContain("fake-claude response");

      // Exactly one fake CLI process was spawned for this execution.
      expect(spawnCalls).toHaveLength(1);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("duplicate execution prevention", () => {
    it("returns the same execution and spawns the CLI once for the same member+message", async () => {
      // Keep exec1 "running" long enough for exec2 to be deduplicated.
      installSpawnMock("succeed", 1500);
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 4);
      const memberId = await getMemberId(4);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "Duplicate check message",
        messageType: "text",
      });

      const exec1 = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
      });
      expect(exec1.status).toBe("queued");

      // Let the first dispatch reach the runtime so the duplicate guard sees
      // a queued/running record.
      await waitForStatus(engine, exec1.executionId, "running");

      const exec2 = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
      });
      expect(exec2.executionId).toBe(exec1.executionId);

      const record = await waitForExecution(engine, exec1.executionId, ["completed"]);
      expect(record?.status).toBe("completed");

      // One CLI invocation total for both dispatch calls.
      expect(spawnCalls).toHaveLength(1);

      // Exactly one execution row exists for this member + triggering message.
      const history = await engine.getExecutionHistory(conversation.id);
      const dupRows = history.filter(
        (e) => e.triggeringMessageId === msg.id && e.memberId === memberId,
      );
      expect(dupRows).toHaveLength(1);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("cancellation terminates the process", () => {
    it("cancels a running execution and records cancelled status", async () => {
      // Keep the child alive long enough to be killable.
      installSpawnMock("slow-succeed", 2000);
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 3);
      const memberId = await getMemberId(3);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "Please cancel me",
        messageType: "text",
      });

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
        timeoutMs: 30000,
      });

      // Wait until the runtime child is actually running, then cancel.
      const started = await waitForStatus(engine, execution.executionId, "running");
      expect(started).toBe(true);

      await engine.cancelExecution(execution.executionId);

      const record = await waitForExecution(engine, execution.executionId, ["cancelled"]);
      expect(record?.status).toBe("cancelled");
      expect(record?.completedAt).toBeDefined();

      // No response message and no failure message may be persisted.
      const msgs = await engine.getConversationMessages(conversation.id);
      expect(msgs.filter((m) => m.senderType === "council_member")).toHaveLength(0);
      expect(msgs.filter((m) => m.messageType === "system")).toHaveLength(0);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("failure persistence", () => {
    it("persists a failed execution with execution error type", async () => {
      setMode("fail");
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 2);
      const memberId = await getMemberId(2);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "This will fail",
        messageType: "text",
      });

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
      });

      const record = await waitForExecution(engine, execution.executionId, ["failed"]);
      expect(record?.status).toBe("failed");
      expect(record?.errorMessage).toMatch(/^\[Execution failed: execution\]/);
      expect(record?.durationMs).toBeGreaterThanOrEqual(0);

      // A system message records the failure in the conversation.
      const msgs = await engine.getConversationMessages(conversation.id);
      const systemMsgs = msgs.filter((m) => m.messageType === "system");
      expect(systemMsgs).toHaveLength(1);
      expect(systemMsgs[0]?.content).toMatch(/^\[Execution failed: execution\]/);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("persists an auth failure as auth error type", async () => {
      setMode("auth");
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 1);
      const memberId = await getMemberId(1);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "Auth check",
        messageType: "text",
      });

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
      });

      const record = await waitForExecution(engine, execution.executionId, ["failed"]);
      expect(record?.status).toBe("failed");
      expect(record?.errorMessage).toMatch(/^\[Execution failed: auth\]/);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("persists a timeout as timeout error type", async () => {
      setMode("timeout"); // child never exits -> adapter kills it
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 1);
      const memberId = await getMemberId(1);
      const msg = await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "Timeout check",
        messageType: "text",
      });

      const execution = await engine.startExecutionFromMessage({
        conversationId: conversation.id,
        memberId,
        triggeringMessageId: msg.id,
        timeoutMs: 300,
      });

      const record = await waitForExecution(engine, execution.executionId, ["failed"]);
      expect(record?.status).toBe("failed");
      expect(record?.errorMessage).toMatch(/^\[Execution failed: timeout\]/);
      expect(record?.durationMs ?? 0).toBeGreaterThanOrEqual(250);

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("persistence across restart", () => {
    it("new engine instance reads conversation, message and execution state from DB", async () => {
      setMode("succeed");
      resetCallLog();

      const conversation = await engine.createDirectConversation(OWNER_ID, 2, undefined);
      await engine.addMessage({
        conversationId: conversation.id,
        senderId: OWNER_ID,
        senderType: "owner",
        content: "Initial question",
        messageType: "text",
      });

      const memberId = await getMemberId(2);
      const execution = await engine.dispatchResponse(conversation.id, memberId);
      await waitForExecution(engine, execution.executionId, ["completed"]);

      // Simulate restart: a brand-new engine instance over the same DB.
      const restarted = new CouncilOrchestrationEngine(
        { maxTurns: 10, defaultTimeoutMs: 5000 },
        new ClaudeCodeRuntimeAdapter("claude", [], 5000),
      );

      const restored = await restarted.getConversationById(conversation.id);
      expect(restored).not.toBeNull();
      expect(restored?.type).toBe("direct");
      expect(restored?.title).toContain("Direct");

      const msgs = await restarted.getConversationMessages(conversation.id);
      expect(msgs).toHaveLength(2); // owner question + member response
      expect(msgs.some((m) => m.content === "Initial question")).toBe(true);

      const restoredExecution = await restarted.getExecutionById(execution.executionId);
      expect(restoredExecution?.status).toBe("completed");
      expect(restoredExecution?.outputMessageId).toBeDefined();

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });

  describe("startup recovery resumes interrupted discussions", () => {
    it("recovers a running discussion after a simulated restart", async () => {
      setMode("succeed");
      resetCallLog();

      const conversation = await engine.createCouncilWideConversation(
        OWNER_ID,
        "Recovery discussion",
        "Let's recover this discussion.",
      );

      const state = await engine.startDiscussion(conversation.id, 3);
      expect(state.status).toBe("running");

      // Simulate restart: new engine instance, recovery must resume it.
      const restarted = new CouncilOrchestrationEngine(
        { maxTurns: 10, defaultTimeoutMs: 5000 },
        new ClaudeCodeRuntimeAdapter("claude", [], 5000),
      );

      const recovered = await restarted.startupRecovery();
      expect(Array.isArray(recovered)).toBe(true);
      expect(recovered).toContain(conversation.id);

      const resumedState = await restarted.getDiscussionState(conversation.id);
      expect(resumedState?.status).toBe("running");

      await restarted.cancelDiscussion(conversation.id);
      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });
});
