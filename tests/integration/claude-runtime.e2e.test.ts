import { db } from "@/db";
import {
  councilMembers,
  councilSeats,
  conversations,
  executions,
  messages,
} from "@/db/schema";
import type { ExecutionRecord } from "@/domains/council/orchestration";
import {
  cancelExecution,
  dispatchResponse,
  getExecutionById,
} from "@/domains/council/orchestration-executions";
import {
  createDirectConversation,
  getConversationMessages,
} from "@/domains/council/orchestration-conversations";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const OWNER_ID = "owner-e2e-runtime";
const CALL_LOG = path.resolve(
  process.cwd(),
  `.test-db`,
  `fake-claude-e2e-${process.env.VITEST_WORKER_ID ?? "single"}.log`,
);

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

async function seedDb(): Promise<void> {
  for (let i = 1; i <= 11; i++) {
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent: i <= 4,
        role: i <= 4 ? ("permanent-founder") : ("at-large"),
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
  db.delete(messages).where(eq(messages.conversationId, "conv-e2e-runtime-1")).run();
  db.delete(executions).where(eq(executions.conversationId, "conv-e2e-runtime-1")).run();
  db.delete(conversations).where(eq(conversations.id, "conv-e2e-runtime-1")).run();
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
  executionId: string,
  expectedStatuses: Array<ExecutionRecord["status"]>,
  timeoutMs = 5000,
): Promise<ExecutionRecord | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const record = await getExecutionById(executionId);
    if (record && expectedStatuses.includes(record.status)) {
      return record;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return getExecutionById(executionId);
}

vi.mock("node:child_process", (importActual) => {
  const actual = importActual as unknown as typeof import("node:child_process");
  return { ...actual, spawn: vi.fn() };
});

import { spawn } from "node:child_process";
const spawnMock = vi.mocked(spawn);

let spawnCalls: Array<{
  cmd: string;
  args: string[];
  env: Record<string, string>;
}> = [];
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
  process.env.ANTHROPIC_BASE_URL = "http://127.0.0.1:31415";
  process.env.ANTHROPIC_AUTH_TOKEN = "test-token-e2e";
  process.env.PATH = `${path.resolve(process.cwd(), "tests", "fixtures")}${path.delimiter}${process.env.PATH ?? ""}`;
});

afterAll(() => {
  if (originalPath !== undefined) {
    process.env.PATH = originalPath;
  }
  delete process.env.ANTHROPIC_BASE_URL;
  delete process.env.ANTHROPIC_AUTH_TOKEN;
});

describe("Claude Code runtime E2E", () => {
  beforeAll(async () => {
    await seedDb();
    installSpawnMock("succeed");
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

      const conversation = await createDirectConversation(
        OWNER_ID,
        4,
        "What should our Q1 focus be?",
      );
      const memberId = await getMemberId(4);

      const execution = await dispatchResponse(conversation.id, memberId);
      expect(execution.status).toBe("queued");

      const record = await waitForExecution(execution.executionId, [
        "completed",
        "failed",
      ]);
      expect(record).not.toBeNull();
      if (!record) throw new Error("execution record not found");
      expect(record.status).toBe("completed");
      expect(record.outputMessageId).toBeDefined();

      // The fake CLI response was persisted as a message.
      const msgs = await getConversationMessages(conversation.id);
      const execMsgs = msgs.filter((m: { senderType: string }) => m.senderType === "system");
      expect(execMsgs.length).toBeGreaterThan(0);

      // Exactly one fake CLI process was spawned.
      expect(spawnCalls).toHaveLength(1);
      const firstCall = spawnCalls[0];
      expect(firstCall).toBeDefined();
      expect(firstCall?.cmd).toBe("claude");
      expect(firstCall?.args).toContain("-p");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("passes ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN to the child process", async () => {
      setMode("succeed");
      resetCallLog();

      const conversation = await createDirectConversation(
        OWNER_ID,
        4,
        "Check env vars",
      );
      const memberId = await getMemberId(4);

      const execution = await dispatchResponse(conversation.id, memberId);
      await waitForExecution(execution.executionId, ["completed"], 5000);

      const env = spawnCalls[spawnCalls.length - 1]?.env ?? {};
      expect(env.ANTHROPIC_BASE_URL).toBe("http://127.0.0.1:31415");
      expect(env.ANTHROPIC_AUTH_TOKEN).toBe("test-token-e2e");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("handles failed execution and persists the failure state", async () => {
      setMode("fail");
      resetCallLog();

      const conversation = await createDirectConversation(
        OWNER_ID,
        4,
        "This will fail",
      );
      const memberId = await getMemberId(4);

      const execution = await dispatchResponse(conversation.id, memberId);
      expect(execution.status).toBe("queued");

      const record = await waitForExecution(execution.executionId, [
        "completed",
        "failed",
      ]);
      expect(record).not.toBeNull();
      if (!record) throw new Error("execution record not found");
      expect(record.status).toBe("failed");
      expect(record.errorMessage).toBeDefined();

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("handles timeout and marks execution as failed", async () => {
      setMode("timeout", 10000);
      resetCallLog();

      const conversation = await createDirectConversation(
        OWNER_ID,
        4,
        "This will timeout",
      );
      const memberId = await getMemberId(4);

      const execution = await dispatchResponse(conversation.id, memberId, 1000);
      const record = await waitForExecution(execution.executionId, [
        "completed",
        "failed",
      ], 5000);
      expect(record).not.toBeNull();
      if (!record) throw new Error("execution record not found");
      expect(record.status).toBe("failed");
      expect(record.errorType).toBe("timeout");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });

    it("cancellation marks execution as cancelled", async () => {
      setMode("succeed", 5000);
      resetCallLog();

      const conversation = await createDirectConversation(
        OWNER_ID,
        4,
        "This will be cancelled",
      );
      const memberId = await getMemberId(4);

      const execution = await dispatchResponse(conversation.id, memberId);
      expect(execution.status).toBe("queued");

      await cancelExecution(execution.executionId);
      const record = await waitForExecution(execution.executionId, [
        "completed",
        "failed",
        "cancelled",
      ], 5000);
      expect(record).not.toBeNull();
      if (!record) throw new Error("execution record not found");
      expect(record.status).toBe("cancelled");

      db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
    });
  });
});
