import { db } from "@/db";
import {
  candidates,
  conversationParticipants,
  conversations,
  councilMembers,
  councilSeats,
  discussions,
  executions,
  messages,
  systemState,
} from "@/db/schema";
import {
  clearExecutionStream,
  clearExecutionStreamIfEmpty,
  getExecutionLastChunkIndex,
  getExecutionTerminalState,
  startStreamingExecution,
  subscribeToExecutionStream,
} from "@/domains/council/orchestration-executions";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", (importActual) => {
  const actual = importActual as unknown as typeof import("node:child_process");
  return { ...actual, spawn: vi.fn() };
});

import { spawn } from "node:child_process";
const spawnMock = vi.mocked(spawn);

const OWNER_ID = "owner-principal-streaming";

let memberId: string;
let conversationId: string;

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

function seedDb(): void {
  memberId = randomUUID();
  conversationId = randomUUID();

  db.insert(councilSeats)
    .values([
      {
        seat: 1,
        isPermanent: true,
        role: "permanent-founder",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        seat: 2,
        isPermanent: false,
        role: "at-large",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(councilMembers)
    .values({
      id: memberId,
      seat: 1,
      role: "permanent-founder",
      agentId: "agent-steve-jobs",
      active: true,
      termStart: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing()
    .run();

  db.insert(conversations)
    .values({
      id: conversationId,
      type: "direct",
      ownerId: OWNER_ID,
      title: "Streaming test conversation",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing()
    .run();

  db.insert(conversationParticipants)
    .values({
      id: randomUUID(),
      conversationId,
      actorId: OWNER_ID,
      actorType: "owner",
      joinedAt: new Date(),
    })
    .onConflictDoNothing()
    .run();
}

function cleanupDb(): void {
  db.delete(executions).run();
  db.delete(messages).run();
  db.delete(discussions).run();
  db.delete(candidates).run();
  db.delete(conversationParticipants).run();
  db.delete(conversations).run();
  db.delete(councilMembers).run();
  db.delete(councilSeats).run();
  db.delete(systemState).run();
}

beforeAll(() => {
  installSpawnMock("succeed");
});

beforeEach(() => {
  cleanupDb();
  seedDb();
  installSpawnMock("succeed");
});

afterEach(() => {
  cleanupDb();
});

afterAll(() => {
  cleanupDb();
});

function makeTriggeringMessage(): string {
  const id = randomUUID();
  db.insert(messages)
    .values({
      id,
      conversationId,
      senderId: OWNER_ID,
      senderType: "owner",
      content: "Streaming test message",
      messageType: "text",
      createdAt: new Date(),
    })
    .run();
  return id;
}

async function waitForTerminal(executionId: string, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const row = await db.select().from(executions).where(eq(executions.id, executionId)).limit(1);
    const status = row[0]?.status;
    if (status === "completed" || status === "failed" || status === "cancelled") return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Execution ${executionId} did not reach terminal state`);
}

describe("orchestration streaming integration", () => {
  it("streams chunks through startStreamingExecution and persists completion", async () => {
    const triggeringMessageId = makeTriggeringMessage();
    const received: string[] = [];

    const record = await startStreamingExecution({
      conversationId,
      memberId,
      triggeringMessageId,
      onChunk: (chunk, isFinal) => {
        received.push(chunk);
        if (isFinal) {
          received.push(`__FINAL__:${isFinal}`);
        }
      },
    });

    expect(record.executionId).toBeDefined();
    expect(record.status).toBe("queued");

    await waitForTerminal(record.executionId);

    const finalRow = await db
      .select()
      .from(executions)
      .where(eq(executions.id, record.executionId))
      .limit(1);
    expect(finalRow[0]?.status).toBe("completed");

    expect(received.length).toBeGreaterThan(0);
  });

  it("terminal state is available after completion for late subscribers", async () => {
    const triggeringMessageId = makeTriggeringMessage();

    const record = await startStreamingExecution({
      conversationId,
      memberId,
      triggeringMessageId,
      onChunk: () => {},
    });

    await waitForTerminal(record.executionId);

    const terminal = getExecutionTerminalState(record.executionId);
    expect(terminal).toBeDefined();
    expect(terminal?.status).toBe("completed");
    expect(terminal?.isFinal).toBe(true);

    const lastIdx = getExecutionLastChunkIndex(record.executionId);
    expect(lastIdx).toBeDefined();
    expect(typeof lastIdx).toBe("number");
  });

  it("multiple subscribers receive the same terminal event", async () => {
    const triggeringMessageId = makeTriggeringMessage();

    const record = await startStreamingExecution({
      conversationId,
      memberId,
      triggeringMessageId,
      onChunk: () => {},
    });

    const sub1Chunks: string[] = [];
    const sub2Chunks: string[] = [];

    const unsub1 = subscribeToExecutionStream(record.executionId, (e) => sub1Chunks.push(e.chunk));
    const unsub2 = subscribeToExecutionStream(record.executionId, (e) => sub2Chunks.push(e.chunk));

    await waitForTerminal(record.executionId);

    // Give event bus a moment to deliver to late subscribers
    await new Promise((resolve) => setTimeout(resolve, 200));

    unsub1();
    unsub2();

    expect(sub1Chunks.length).toBeGreaterThan(0);
    expect(sub2Chunks.length).toBeGreaterThan(0);
    const sub1Last = sub1Chunks[sub1Chunks.length - 1];
    const sub2Last = sub2Chunks[sub2Chunks.length - 1];
    expect(sub1Last).toBe("");
    expect(sub2Last).toBe("");
  });

  it("disconnecting all subscribers then clearing cleans up stream state", async () => {
    const triggeringMessageId = makeTriggeringMessage();

    const record = await startStreamingExecution({
      conversationId,
      memberId,
      triggeringMessageId,
      onChunk: () => {},
    });

    const unsub1 = subscribeToExecutionStream(record.executionId, () => {});
    const unsub2 = subscribeToExecutionStream(record.executionId, () => {});

    unsub1();
    unsub2();

    await waitForTerminal(record.executionId);

    clearExecutionStreamIfEmpty(record.executionId);
    expect(getExecutionTerminalState(record.executionId)).toBeUndefined();
    expect(getExecutionLastChunkIndex(record.executionId)).toBeUndefined();
  });

  it("clearExecutionStream clears unconditionally", async () => {
    const triggeringMessageId = makeTriggeringMessage();

    const record = await startStreamingExecution({
      conversationId,
      memberId,
      triggeringMessageId,
      onChunk: () => {},
    });

    await waitForTerminal(record.executionId);

    expect(getExecutionTerminalState(record.executionId)).toBeDefined();

    clearExecutionStream(record.executionId);
    expect(getExecutionTerminalState(record.executionId)).toBeUndefined();
    expect(getExecutionLastChunkIndex(record.executionId)).toBeUndefined();
  });
});
