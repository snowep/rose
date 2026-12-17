import { db } from "@/db";
import type { Execution, Message, NewExecution } from "@/db/schema";
import { councilMembers, executions, messages } from "@/db/schema";
import type { CouncilMember } from "@/domains/council/types";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { mapDbCouncilMember } from "./mappers";
import {
  addMessage,
  getConversationById,
  getConversationParticipants,
  getLastMessage,
  getMemberByAgentId,
  resolveIdentity,
} from "./orchestration-conversations";
import type { ClaudeCodeRuntimeAdapter } from "./runtime/claude-code-adapter";
import {
  clearExecution,
  clearExecutionIfEmpty,
  getLastChunkIndex,
  getTerminalState,
  publishChunk,
  subscribeToExecution,
} from "./streaming-execution-events";

let injectedRuntime: ClaudeCodeRuntimeAdapter | null = null;
let injectedDefaultTimeoutMs: number | null = null;

export function setInjectedRuntime(runtime: ClaudeCodeRuntimeAdapter | null): void {
  injectedRuntime = runtime;
}

export function setInjectedDefaultTimeoutMs(timeoutMs: number | null): void {
  injectedDefaultTimeoutMs = timeoutMs;
}

const runningExecutions = new Set<string>();
const cancelControllers = new Map<string, AbortController>();
const inFlightExecutions = new Map<string, Promise<void>>();

export function getRunningExecutions(): Set<string> {
  return runningExecutions;
}

export function getCancelControllers(): Map<string, AbortController> {
  return cancelControllers;
}

export function getInFlightExecutions(): Map<string, Promise<void>> {
  return inFlightExecutions;
}

export function isUniqueConstraintViolation(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      (error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE" ||
      /UNIQUE constraint failed/i.test(error.message)
    );
  }
  return false;
}

export type ExecutionRecord = {
  executionId: string;
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  status: Execution["status"];
  startedAt?: Date;
  completedAt?: Date;
  durationMs?: number;
  errorMessage?: string;
  errorType?: string;
  outputMessageId?: string;
  timeoutMs?: number;
  retryCount: number;
  maxRetries: number;
  createdAt: Date;
  updatedAt: Date;
};

export type RuntimeInvocation = {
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
  abortSignal?: AbortSignal;
};

export async function startExecutionFromMessage(input: {
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  inputContext?: Record<string, unknown>;
  timeoutMs?: number;
  onChunk?: (chunk: string, isFinal: boolean) => void;
}): Promise<ExecutionRecord> {
  const member = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.id, input.memberId))
    .limit(1);
  const councilMember = member[0];
  if (!councilMember) {
    throw new Error("Member not found");
  }

  const identity = await resolveIdentity(councilMember.agentId);
  if (!identity) {
    const executionId = randomUUID();
    const now = new Date();
    await db.insert(executions).values({
      id: executionId,
      conversationId: input.conversationId,
      memberId: input.memberId,
      triggeringMessageId: input.triggeringMessageId,
      status: "failed",
      startedAt: null,
      completedAt: now,
      durationMs: null,
      errorMessage:
        "[Execution failed: identity] No Council identity available for the target member",
      updatedAt: now,
      errorType: "identity",
      retryCount: 0,
      maxRetries: 3,
      timeoutMs: input.timeoutMs ?? injectedDefaultTimeoutMs ?? 120000,
      inputContext: JSON.stringify(input.inputContext ?? {}),
    });
    throw new Error("No Council identity available for the target member");
  }

  const executionId = randomUUID();
  const now = new Date();

  const execution: NewExecution = {
    id: executionId,
    conversationId: input.conversationId,
    memberId: input.memberId,
    triggeringMessageId: input.triggeringMessageId,
    status: "queued",
    startedAt: null,
    completedAt: null,
    durationMs: null,
    errorMessage: null,
    outputMessageId: null,
    createdAt: now,
    updatedAt: now,
    retryCount: 0,
    maxRetries: 3,
    timeoutMs: input.timeoutMs ?? injectedDefaultTimeoutMs ?? 120000,
    inputContext: JSON.stringify(input.inputContext ?? {}),
  };

  try {
    await db.insert(executions).values(execution);
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      const existing = await db
        .select()
        .from(executions)
        .where(
          and(
            eq(executions.memberId, input.memberId),
            eq(executions.triggeringMessageId, input.triggeringMessageId),
          ),
        )
        .limit(1);
      const existingRow = existing[0];
      if (existingRow) {
        return toExecutionRecord(existingRow);
      }
    }
    throw error;
  }

  const record: ExecutionRecord = {
    executionId,
    conversationId: input.conversationId,
    memberId: input.memberId,
    triggeringMessageId: input.triggeringMessageId,
    status: "queued",
    startedAt: undefined,
    completedAt: undefined,
    durationMs: undefined,
    errorMessage: undefined,
    errorType: undefined,
    outputMessageId: undefined,
    timeoutMs: input.timeoutMs ?? injectedDefaultTimeoutMs ?? 120000,
    retryCount: 0,
    maxRetries: 3,
    createdAt: now,
    updatedAt: now,
  };

  // Start the execution in the background. When `onChunk` is provided, the
  // streaming path delivers incremental output via the event bus.
  const completion = runExecution(executionId, identity.agentId, input.onChunk)
    .then(() => {
      inFlightExecutions.delete(executionId);
    })
    .catch(() => {
      inFlightExecutions.delete(executionId);
    });
  inFlightExecutions.set(executionId, completion);

  return record;
}

export async function awaitExecution(
  executionId: string,
  options: { timeoutMs?: number } = {},
): Promise<ExecutionRecord> {
  const inFlight = inFlightExecutions.get(executionId);
  const waitForCompletion = inFlight
    ? Promise.resolve(inFlight)
    : pollToTerminal(executionId).then(() => undefined);

  let completion: Promise<void>;
  if (options.timeoutMs === undefined) {
    completion = waitForCompletion;
  } else {
    completion = Promise.race([
      waitForCompletion,
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error(`Execution ${executionId} did not complete in time`)),
          options.timeoutMs,
        ),
      ),
    ]);
  }

  await completion;
  const record = await getExecutionById(executionId);
  if (!record) throw new Error(`Execution ${executionId} not found`);
  return record;
}

async function pollToTerminal(
  executionId: string,
  options: { timeoutMs?: number } = {},
): Promise<void> {
  const maxWait = options.timeoutMs ?? 30000;
  const deadline = Date.now() + maxWait;
  while (true) {
    const record = await getExecutionById(executionId);
    if (!record) throw new Error(`Execution ${executionId} not found`);
    if (
      record.status === "completed" ||
      record.status === "failed" ||
      record.status === "cancelled"
    ) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`Execution ${executionId} did not reach terminal state in time`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

export async function dispatchResponse(
  conversationId: string,
  memberId: string,
  timeoutMs?: number,
): Promise<ExecutionRecord> {
  const triggeringMessage = await getLastMessage(conversationId);
  if (!triggeringMessage) {
    throw new Error(`Conversation ${conversationId} has no messages to respond to`);
  }

  return startExecutionFromMessage({
    conversationId,
    memberId,
    triggeringMessageId: triggeringMessage.id,
    timeoutMs,
  });
}

export async function cancelExecution(
  executionId: string,
  options: { callerId?: string; callerType?: "owner" | "council_member" | "system" } = {},
): Promise<void> {
  const record = await getExecutionById(executionId);
  if (!record) {
    throw new Error(`Execution ${executionId} not found`);
  }

  const conversation = await getConversationById(record.conversationId);
  if (!conversation) {
    throw new Error(`Execution ${executionId} references a missing conversation`);
  }
  if (conversation.status !== "active") {
    throw new Error(`Cannot cancel execution in a ${conversation.status} conversation`);
  }

  if (options.callerId && options.callerType) {
    const participants = await getConversationParticipants(record.conversationId);
    const isParticipant = participants.some(
      (p) => p.actorType === options.callerType && p.actorId === options.callerId,
    );
    if (!isParticipant) {
      throw new Error(
        `Caller ${options.callerId} is not a participant of conversation ${record.conversationId}`,
      );
    }
  }

  if (
    record.status === "completed" ||
    record.status === "failed" ||
    record.status === "cancelled"
  ) {
    return;
  }

  // Persist cancelled for any non-terminal execution so runExecution()
  // observes the terminal state and skips its completion/failure branch.
  // Matches "queued" (not yet started) or "running" (in flight).
  await db
    .update(executions)
    .set({ status: "cancelled", completedAt: new Date(), updatedAt: new Date() })
    .where(
      or(
        and(eq(executions.id, executionId), eq(executions.status, "queued")),
        and(eq(executions.id, executionId), eq(executions.status, "running")),
      ),
    );

  // Request abort and await process termination so we only return after
  // the runtime has confirmed the child process exited.
  cancelControllers.get(executionId)?.abort();

  const inFlight = inFlightExecutions.get(executionId);
  if (inFlight) {
    await inFlight;
  }
}

export async function getExecutionById(executionId: string): Promise<ExecutionRecord | null> {
  const rows = await db.select().from(executions).where(eq(executions.id, executionId)).limit(1);
  const row = rows[0];
  return row ? toExecutionRecord(row) : null;
}

export async function getExecutionHistory(conversationId: string): Promise<ExecutionRecord[]> {
  const rows = await db
    .select()
    .from(executions)
    .where(eq(executions.conversationId, conversationId))
    .orderBy(asc(executions.createdAt));

  return rows.map((row) => toExecutionRecord(row));
}

export async function getAllExecutions(limit = 100): Promise<ExecutionRecord[]> {
  const rows = await db.select().from(executions).orderBy(desc(executions.createdAt)).limit(limit);

  return rows.map((row) => toExecutionRecord(row));
}

export function toExecutionRecord(row: Execution): ExecutionRecord {
  return {
    executionId: row.id,
    conversationId: row.conversationId,
    memberId: row.memberId,
    triggeringMessageId: row.triggeringMessageId,
    status: row.status,
    startedAt: row.startedAt ? new Date(row.startedAt) : undefined,
    completedAt: row.completedAt ? new Date(row.completedAt) : undefined,
    durationMs: row.durationMs ?? undefined,
    errorMessage: row.errorMessage ?? undefined,
    errorType: row.errorType ?? undefined,
    outputMessageId: row.outputMessageId ?? undefined,
    timeoutMs: row.timeoutMs ?? undefined,
    retryCount: row.retryCount,
    maxRetries: row.maxRetries,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  };
}

export async function runExecution(
  executionId: string,
  agentId: string,
  onChunk?: (chunk: string, isFinal: boolean) => void,
): Promise<void> {
  if (runningExecutions.has(executionId)) return;

  while (runningExecutions.size >= 3) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  runningExecutions.add(executionId);
  const controller = new AbortController();
  cancelControllers.set(executionId, controller);

  try {
    const rows = await db.select().from(executions).where(eq(executions.id, executionId)).limit(1);
    const row = rows[0];
    if (!row) throw new Error(`Execution ${executionId} record missing`);

    if (row.status !== "queued") return;

    const startedAt = new Date();
    const runningUpdate = await db
      .update(executions)
      .set({ status: "running", startedAt, updatedAt: new Date() })
      .where(and(eq(executions.id, executionId), eq(executions.status, "queued")));

    // Another caller (e.g. cancelExecution) may have moved the row out of
    // "queued" since we read it. Abort so we don't overwrite a terminal state.
    if (runningUpdate.changes === 0) return;

    const member = await getMemberByAgentId(agentId);
    if (!member) {
      await db
        .update(executions)
        .set({
          status: "failed",
          completedAt: new Date(),
          errorMessage:
            "[Execution failed: identity] No Council identity available for the target member",
          errorType: "identity",
          updatedAt: new Date(),
        })
        .where(eq(executions.id, executionId));
      if (onChunk) {
        onChunk("", true);
      }
      return;
    }
    const identity = await resolveIdentity(agentId);
    if (!identity) {
      await db
        .update(executions)
        .set({
          status: "failed",
          completedAt: new Date(),
          errorMessage:
            "[Execution failed: identity] No Council identity available for the target member",
          errorType: "identity",
          updatedAt: new Date(),
        })
        .where(eq(executions.id, executionId));
      if (onChunk) {
        onChunk("", true);
      }
      return;
    }

    const conversationHistory = await getRecentMessages(row.conversationId, 50);
    const triggeringMessage = await db
      .select()
      .from(messages)
      .where(eq(messages.id, row.triggeringMessageId))
      .limit(1);
    const trigger = triggeringMessage[0];
    if (!trigger) {
      throw new Error(`Triggering message ${row.triggeringMessageId} not found`);
    }

    const invocation: RuntimeInvocation = {
      agentId: identity.agentId,
      identity: {
        name: identity.name,
        title: identity.title,
        seat: identity.seat,
        role: identity.role,
        agentId: identity.agentId,
        persona: identity.persona,
        communicationStyle: identity.communicationStyle,
        coreValues: identity.coreValues,
        expertise: identity.expertise,
        decisionApproach: identity.decisionApproach,
      },
      conversationHistory: conversationHistory.map((msg) => ({
        senderId: msg.senderId,
        senderType: msg.senderType,
        content: msg.content,
        messageType: msg.messageType,
        createdAt: msg.createdAt.toISOString(),
      })),
      triggeringMessage: {
        id: trigger.id,
        content: trigger.content,
        senderId: trigger.senderId,
        senderType: trigger.senderType,
      },
      context: {
        conversationId: row.conversationId,
        executionId,
        maxTokens: 4096,
        timeoutMs: row.timeoutMs ?? 120000,
      },
      abortSignal: controller.signal,
    };

    const runtime = injectedRuntime ?? (await import("./runtime")).claudeCodeRuntime;

    // When streaming is requested, use invokeStreaming which emits chunks
    // via onChunk as they arrive from stdout. Chunks are accumulated so the
    // final response message can be persisted, and each chunk is published
    // to the execution event bus for SSE subscribers.
    let accumulatedOutput = "";
    const result = onChunk
      ? await runtime.invokeStreaming(invocation, (chunk, isFinal) => {
          accumulatedOutput += chunk;
          const streamEvent = {
            executionId,
            chunk,
            isFinal,
            status: "running" as const,
          };
          publishChunk(streamEvent);
          onChunk(chunk, isFinal);
        })
      : await runtime.invoke(invocation);

    const completedAt = new Date();
    const durationMs = result.durationMs;
    const finalOutput = onChunk ? accumulatedOutput : (result.output ?? "");

    const cancelledRow = await db
      .select()
      .from(executions)
      .where(eq(executions.id, executionId))
      .limit(1);
    if (cancelledRow[0]?.status === "cancelled") {
      // already persisted by cancelExecution; publish terminal cancelled event
      if (onChunk) {
        publishChunk({
          executionId,
          chunk: "",
          isFinal: true,
          status: "cancelled",
        });
      }
    } else if (result.success && finalOutput) {
      const responseMessage = await addMessage({
        conversationId: row.conversationId,
        senderId: agentId,
        senderType: "council_member",
        content: finalOutput,
        messageType: "text",
      });

      await db
        .update(executions)
        .set({
          status: "completed",
          completedAt,
          durationMs,
          outputMessageId: responseMessage.id,
          updatedAt: new Date(),
        })
        .where(eq(executions.id, executionId));

      // Publish terminal completed event for SSE subscribers.
      if (onChunk) {
        publishChunk({
          executionId,
          chunk: "",
          isFinal: true,
          status: "completed",
        });
      }
    } else if (result.errorType === "cancelled") {
      // User-requested cancellation: preserve the actual terminal state so
      // cancelExecution() can observe it and return. Never write "failed"
      // for a cancellation the user asked for.
      await db
        .update(executions)
        .set({
          status: "cancelled",
          completedAt,
          durationMs,
          errorMessage: "Execution cancelled",
          errorType: "cancelled",
          updatedAt: new Date(),
        })
        .where(eq(executions.id, executionId));

      if (onChunk) {
        publishChunk({
          executionId,
          chunk: "",
          isFinal: true,
          status: "cancelled",
        });
      }
    } else {
      const errorType = result.errorType ?? "execution";
      const safeError = sanitizeError(result.error);
      await db
        .update(executions)
        .set({
          status: "failed",
          completedAt,
          durationMs,
          errorMessage: `[Execution failed: ${errorType}] ${safeError}`,
          errorType,
          updatedAt: new Date(),
        })
        .where(eq(executions.id, executionId));

      await addMessage({
        conversationId: row.conversationId,
        senderId: "system",
        senderType: "system",
        content: `[Execution failed: ${errorType}] ${safeError}`,
        messageType: "system",
      });

      if (onChunk) {
        publishChunk({
          executionId,
          chunk: "",
          isFinal: true,
          status: "failed",
          errorType,
          error: safeError,
        });
      }
    }
  } catch (error) {
    const message = sanitizeError(error instanceof Error ? error.message : "Unknown error");
    try {
      const cancelledRow = await db
        .select()
        .from(executions)
        .where(eq(executions.id, executionId))
        .limit(1);
      if (cancelledRow[0]?.status !== "cancelled") {
        await db
          .update(executions)
          .set({
            status: "failed",
            completedAt: new Date(),
            errorMessage: `[Execution failed: execution] ${message}`,
            errorType: "execution",
            updatedAt: new Date(),
          })
          .where(eq(executions.id, executionId));
      }
    } catch {
      // Best-effort failure persistence; do not mask the original error.
    }
    if (onChunk) {
      publishChunk({
        executionId,
        chunk: "",
        isFinal: true,
        status: "failed",
        errorType: "execution",
        error: message,
      });
    }
  } finally {
    runningExecutions.delete(executionId);
    cancelControllers.delete(executionId);
  }
}

function sanitizeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return String(error);
}

async function getRecentMessages(conversationId: string, limit: number): Promise<Message[]> {
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function getMemberById(memberId: string): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.id, memberId))
    .limit(1);

  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}
export function trackExecution(executionId: string, agentId: string): Promise<void> {
  const existing = inFlightExecutions.get(executionId);
  if (existing) return existing;

  const completion = runExecution(executionId, agentId).finally(() => {
    inFlightExecutions.delete(executionId);
  });

  inFlightExecutions.set(executionId, completion);
  return completion;
}

/**
 * Start a streaming execution. Like `startExecutionFromMessage` but accepts
 * an `onChunk` callback for incremental output delivery. Returns the
 * ExecutionRecord immediately (status "queued"); the execution runs in the
 * background and chunks are published to the event bus via `onChunk`.
 */
export async function startStreamingExecution(input: {
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  inputContext?: Record<string, unknown>;
  timeoutMs?: number;
  onChunk: (chunk: string, isFinal: boolean) => void;
}): Promise<ExecutionRecord> {
  return startExecutionFromMessage({
    conversationId: input.conversationId,
    memberId: input.memberId,
    triggeringMessageId: input.triggeringMessageId,
    inputContext: input.inputContext,
    timeoutMs: input.timeoutMs,
    onChunk: input.onChunk,
  });
}

/**
 * Subscribe to streaming chunk events for an execution (SSE transport).
 * Returns an unsubscribe function. Optionally replays buffered chunks
 * after a given chunk index for reconnection.
 */
export function subscribeToExecutionStream(
  executionId: string,
  handler: (event: import("./streaming-execution-events").StreamChunkEvent) => void,
  options?: { replayAfterChunkIndex?: number },
): () => void {
  return subscribeToExecution(executionId, handler, options);
}

/**
 * Get the terminal state for an execution, if one has been recorded.
 */
export function getExecutionTerminalState(
  executionId: string,
): import("./streaming-execution-events").StreamChunkEvent | undefined {
  return getTerminalState(executionId);
}

/**
 * Get the last chunk index for an execution (for SSE Last-Event-ID).
 */
export function getExecutionLastChunkIndex(executionId: string): number | undefined {
  return getLastChunkIndex(executionId);
}

/**
 * Clear all stream state for an execution after the last subscriber
 * disconnects and the terminal state has been delivered.
 */
export function clearExecutionStream(executionId: string): void {
  clearExecution(executionId);
}

/**
 * Clear stream state ONLY if execution is terminal and no subscribers remain.
 * Safe to call on every disconnect - won't clear if other clients are connected
 * or execution is still running.
 */
export function clearExecutionStreamIfEmpty(executionId: string): void {
  clearExecutionIfEmpty(executionId);
}
