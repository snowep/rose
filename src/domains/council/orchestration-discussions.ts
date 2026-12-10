import { db } from "@/db";
import type { NewDiscussion, NewExecution } from "@/db/schema";
import { conversations, discussions, executions, systemState } from "@/db/schema";
import { and, asc, eq, or } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  getConversationById,
  getLastMessage,
  getMemberByAgentId,
  getOccupiedMembers,
} from "./orchestration-conversations";
import {
  cancelExecution as cancelExecutionImpl,
  runExecution as runExecutionImpl,
} from "./orchestration-executions";

export interface DiscussionState {
  conversationId: string;
  status: "pending" | "running" | "completed" | "cancelled" | "failed";
  currentTurn: number;
  maxTurns: number;
  participantAgentIds: string[];
  currentSpeakerIndex: number;
  lastMessageId?: string;
  startedAt?: Date;
  completedAt?: Date;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MAX_TURNS_DEFAULT = 20;

export function parseParticipants(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[];
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed as string[];
    } catch {
      // fall through
    }
  }
  return [];
}

export async function startDiscussion(
  conversationId: string,
  maxTurns?: number,
): Promise<DiscussionState> {
  const conversation = await getConversationById(conversationId);
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`);
  }
  if (conversation.type !== "council-wide") {
    throw new Error(`Discussion requires a council-wide conversation`);
  }
  if (conversation.status !== "active") {
    throw new Error(`Conversation ${conversationId} is not active`);
  }

  const existing = await getDiscussionState(conversationId);
  if (existing && (existing.status === "running" || existing.status === "pending")) {
    throw new Error(`Discussion ${conversationId} is already ${existing.status}`);
  }

  await db
    .insert(systemState)
    .values({
      key: "startup_recovery_done",
      value: "false",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemState.key,
      set: { value: "false", updatedAt: new Date() },
    });

  const members = await getOccupiedMembers();
  const participantAgentIds = members.map((m) => m.agentId);

  const state: NewDiscussion = {
    conversationId,
    status: "running",
    currentTurn: 0,
    maxTurns: maxTurns ?? MAX_TURNS_DEFAULT,
    participantActorIds: participantAgentIds,
    currentSpeakerIndex: 0,
    lastMessageId: null,
    startedAt: new Date(),
    completedAt: null,
    failureReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await db
    .insert(discussions)
    .values(state)
    .onConflictDoUpdate({
      target: discussions.conversationId,
      set: {
        status: "running",
        currentTurn: 0,
        maxTurns: state.maxTurns,
        participantActorIds: state.participantActorIds,
        currentSpeakerIndex: 0,
        lastMessageId: null,
        startedAt: state.startedAt,
        completedAt: null,
        failureReason: null,
        updatedAt: new Date(),
      },
    });

  void processNextTurn(conversationId);

  return toDiscussionState(state);
}

export async function cancelDiscussion(conversationId: string): Promise<void> {
  const state = await getDiscussionState(conversationId);
  if (!state) {
    throw new Error(`Discussion ${conversationId} not found`);
  }

  await db
    .update(discussions)
    .set({ status: "cancelled", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(discussions.conversationId, conversationId));

  const rows = await db
    .select()
    .from(executions)
    .where(eq(executions.conversationId, conversationId));

  for (const row of rows) {
    if (row.status === "queued" || row.status === "running") {
      await cancelExecutionImpl(row.id);
    }
  }

  await db
    .update(conversations)
    .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));

  await maybeSetRecoveryFlag();
}

export async function restartDiscussion(conversationId: string): Promise<void> {
  const conversation = await getConversationById(conversationId);
  if (!conversation) {
    throw new Error(`Conversation ${conversationId} not found`);
  }
  if (conversation.type !== "council-wide") {
    throw new Error(`Discussion requires a council-wide conversation`);
  }

  const existingExecutions = await db
    .select()
    .from(executions)
    .where(eq(executions.conversationId, conversationId));

  for (const exec of existingExecutions) {
    if (exec.status === "queued" || exec.status === "running") {
      await cancelExecutionImpl(exec.id);
    }
  }

  await db
    .update(discussions)
    .set({
      status: "pending",
      currentTurn: 0,
      currentSpeakerIndex: 0,
      lastMessageId: null,
      failureReason: null,
      startedAt: null,
      completedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(discussions.conversationId, conversationId));
}

export async function getDiscussionState(conversationId: string): Promise<DiscussionState | null> {
  const rows = await db
    .select()
    .from(discussions)
    .where(eq(discussions.conversationId, conversationId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    conversationId: row.conversationId,
    status: row.status as DiscussionState["status"],
    currentTurn: row.currentTurn,
    maxTurns: row.maxTurns ?? MAX_TURNS_DEFAULT,
    participantAgentIds: parseParticipants(row.participantActorIds),
    currentSpeakerIndex: row.currentSpeakerIndex,
    lastMessageId: row.lastMessageId ?? undefined,
    startedAt: row.startedAt ?? undefined,
    completedAt: row.completedAt ?? undefined,
    failureReason: row.failureReason ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function resumeInterruptedDiscussions(): Promise<string[]> {
  const resumed: string[] = [];
  const handledConversations = new Set<string>();

  // 1. Running discussions from the previous process need their turn loop
  //    resumed. This is the fallback source when executions haven't been
  //    created yet (processNextTurn runs asynchronously after startDiscussion).
  const runningDiscussions = await db
    .select()
    .from(discussions)
    .where(eq(discussions.status, "running"));

  for (const discussion of runningDiscussions) {
    handledConversations.add(discussion.conversationId);

    // Mark any running executions from the previous process as interrupted.
    const stuckExecutions = await db
      .select()
      .from(executions)
      .where(
        and(
          eq(executions.conversationId, discussion.conversationId),
          eq(executions.status, "running"),
        ),
      );
    for (const exec of stuckExecutions) {
      await db
        .update(executions)
        .set({
          status: "failed",
          errorMessage: "Execution killed on application restart",
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(executions.id, exec.id));
    }

    void processNextTurn(discussion.conversationId);
    resumed.push(discussion.conversationId);
  }

  // 2. Direct-message executions (no running discussion record) as primary
  //    source of truth for conversations without a discussion.
  const directExecutions = await db
    .select()
    .from(executions)
    .where(or(eq(executions.status, "queued"), eq(executions.status, "running")))
    .orderBy(asc(executions.createdAt));

  for (const exec of directExecutions) {
    // Avoid processing the same conversation twice.
    if (handledConversations.has(exec.conversationId)) continue;
    handledConversations.add(exec.conversationId);

    const discussion = await getDiscussionState(exec.conversationId);
    if (discussion && discussion.status === "running") continue; // handled above

    if (exec.status === "running") {
      // Running executions are interrupted by the restart.
      await db
        .update(executions)
        .set({
          status: "failed",
          errorMessage: "Execution interrupted on application restart",
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(executions.id, exec.id));
    } else if (exec.status === "queued") {
      // Queued direct-message execution: re-dispatch. The unique constraint
      // on (memberId, triggeringMessageId) prevents a second response for
      // the same triggering message.
      const member = await getMemberByAgentId(exec.memberId as string);
      if (member) {
        await runExecutionImpl(exec.id, member.agentId);
      }
      resumed.push(exec.conversationId);
    }
  }

  return resumed;
}

let startupRecoveryPromise: Promise<string[]> | undefined;

export async function startupRecovery(
  resume: () => Promise<string[]> = resumeInterruptedDiscussions,
): Promise<string[]> {
  // Process-lifetime guard: run recovery once per process. A new server
  // process gets fresh module state and will recover again, which is
  // correct because executions interrupted by a previous process need
  // recovery on every restart.
  if (startupRecoveryPromise) {
    return startupRecoveryPromise;
  }

  // Attach a catch handler directly to the promise so that an asynchronous
  // rejection resets the guard, allowing recovery to be retried on the next
  // call. A synchronous try/catch only catches throws that happen before
  // the first await in resumeInterruptedDiscussions().
  startupRecoveryPromise = resume().catch((error) => {
    startupRecoveryPromise = undefined;
    throw error;
  });
  return startupRecoveryPromise;
}

export async function maybeSetRecoveryFlag(): Promise<void> {
  const running = await db
    .select()
    .from(discussions)
    .where(eq(discussions.status, "running"))
    .limit(1);
  if (running.length === 0) {
    await db
      .insert(systemState)
      .values({
        key: "startup_recovery_done",
        value: "true",
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemState.key,
        set: { value: "true", updatedAt: new Date() },
      });
  }
}

export function toDiscussionState(row: {
  conversationId: string;
  status?: string;
  currentTurn?: number;
  maxTurns?: number;
  participantActorIds: unknown;
  currentSpeakerIndex?: number;
  lastMessageId?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  failureReason?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}): DiscussionState {
  return {
    conversationId: row.conversationId,
    status: row.status as DiscussionState["status"],
    currentTurn: row.currentTurn ?? 0,
    maxTurns: row.maxTurns ?? MAX_TURNS_DEFAULT,
    participantAgentIds: parseParticipants(row.participantActorIds),
    currentSpeakerIndex: row.currentSpeakerIndex ?? 0,
    lastMessageId: row.lastMessageId ?? undefined,
    startedAt: row.startedAt ?? undefined,
    completedAt: row.completedAt ?? undefined,
    failureReason: row.failureReason ?? undefined,
    createdAt: row.createdAt ?? new Date(),
    updatedAt: row.updatedAt ?? new Date(),
  };
}

async function processNextTurn(conversationId: string): Promise<void> {
  const state = await getDiscussionState(conversationId);
  if (!state || state.status !== "running") return;

  if (state.currentTurn >= state.maxTurns) {
    await completeDiscussion(conversationId);
    return;
  }

  const agentId =
    state.participantAgentIds[state.currentSpeakerIndex % state.participantAgentIds.length];
  if (!agentId) {
    await completeDiscussion(conversationId);
    return;
  }

  const member = await getMemberByAgentId(agentId);
  if (!member) {
    await db
      .update(discussions)
      .set({
        status: "failed",
        failureReason: "No Council identity available for a discussion participant",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(discussions.conversationId, conversationId));
    await db
      .update(conversations)
      .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
    return;
  }

  const triggeringMessage = await getLastMessage(conversationId);
  if (!triggeringMessage) {
    await completeDiscussion(conversationId);
    return;
  }

  const executionId = randomUUID();
  const now = new Date();
  const execution: NewExecution = {
    id: executionId,
    conversationId,
    memberId: member.id,
    triggeringMessageId: triggeringMessage.id,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    retryCount: 0,
    maxRetries: 3,
    timeoutMs: 120000,
    inputContext: JSON.stringify({ discussion: true, turn: state.currentTurn }),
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
            eq(executions.memberId, member.id),
            eq(executions.triggeringMessageId, triggeringMessage.id),
          ),
        )
        .limit(1);
      if (existing[0]) {
        await runExecutionImpl(existing[0].id, agentId);
        return;
      }
    }
    throw error;
  }

  await db
    .update(discussions)
    .set({
      lastMessageId: triggeringMessage.id,
      currentTurn: state.currentTurn + 1,
      updatedAt: new Date(),
    })
    .where(eq(discussions.conversationId, conversationId));

  await runExecutionImpl(executionId, agentId);
}

async function completeDiscussion(conversationId: string): Promise<void> {
  await db
    .update(discussions)
    .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(discussions.conversationId, conversationId));

  await db
    .update(conversations)
    .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));

  await maybeSetRecoveryFlag();
}

function isUniqueConstraintViolation(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      (error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE" ||
      /UNIQUE constraint failed/i.test(error.message)
    );
  }
  return false;
}
