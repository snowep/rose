import { db } from "@/db";
import type {
  Conversation,
  ConversationParticipant,
  CouncilMember,
  Message,
  NewConversation,
  NewConversationParticipant,
  NewDiscussion,
  NewExecution,
  NewMessage,
} from "@/db/schema";
import {
  candidates,
  conversationParticipants,
  conversations,
  councilMembers,
  discussions,
  executions,
  messages,
  systemState,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getIdentityByAgentId as getStaticIdentityByAgentId } from "./identities";
import {
  claudeCodeRuntime,
  type ClaudeCodeRuntimeAdapter,
  type RuntimeInvocation,
} from "./runtime/index";

export interface OrchestrationConfig {
  maxTurns: number;
  maxConcurrentExecutions: number;
  defaultTimeoutMs: number;
  maxContextMessages: number;
}

export const DEFAULT_ORCHESTRATION_CONFIG: OrchestrationConfig = {
  maxTurns: 20,
  maxConcurrentExecutions: 3,
  defaultTimeoutMs: 120000,
  maxContextMessages: 50,
};

export const OWNER_ACTOR_ID = "owner-principal";

export type ActorType = "owner" | "council_member" | "system";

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

export interface ExecutionRecord {
  executionId: string;
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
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
}

// Set of currently-executing invocation IDs; guards double-dispatch of the
// same execution. Cancel controllers map execution IDs to abort signals that
// kill the runtime child process on cancelExecution.
// In-memory guards are ephemeral (lost on restart); the database is the
// source of truth and awaitExecution() falls back to polling it after a
// restart so callers can always reach a terminal state.
const runningExecutions = new Set<string>();
const cancelControllers = new Map<string, AbortController>();
// In-flight runExecution promises keyed by execution ID. Resolved when the
// runtime invocation finishes and the outcome is persisted.
const inFlightExecutions = new Map<string, Promise<void>>();

/** true when the error is a SQLite unique-constraint violation. */
function isUniqueConstraintViolation(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      (error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE" ||
      /UNIQUE constraint failed/i.test(error.message)
    );
  }
  return false;
}

/**
 * Sanitizes raw CLI stderr before it is persisted or returned to clients.
 * Strips absolute paths, long tokens that may be credentials, and truncates
 * to a safe length. The classified errorType is the authoritative signal;
 * the message is a user-safe summary only.
 */
function sanitizeError(raw: string | undefined | null): string {
  if (!raw) return "Unknown error";
  const sanitized = raw
    .replace(/[A-Za-z]:\\[^\s]*/g, "[path]")
    .replace(/\/[^\s]*\/[^\s]*/g, "[path]")
    .replace(/sk-[A-Za-z0-9]{20,}/g, "[redacted]")
    .replace(/[A-Za-z0-9+/=]{40,}/g, "[redacted]")
    .trim();
  return sanitized.slice(0, 500) || "Unknown error";
}

export class CouncilOrchestrationEngine {
  private config: OrchestrationConfig;
  private runtime: ClaudeCodeRuntimeAdapter;
  // Cache of discussions marked running in this process, used to resume
  // turn loops after restart. The database row remains authoritative.
  private resumableDiscussions: Set<string> = new Set();

  // Guard against multiple concurrent startup recovery loops.
  private startupRecoveryDone = false;

  constructor(
    config: Partial<OrchestrationConfig> = {},
    runtime: ClaudeCodeRuntimeAdapter = claudeCodeRuntime,
  ) {
    this.config = { ...DEFAULT_ORCHESTRATION_CONFIG, ...config };
    this.runtime = runtime;
  }

  // ---------------------------------------------------------------------------
  // Conversations and participants
  // ---------------------------------------------------------------------------

  async createDirectConversation(
    ownerId: string,
    memberSeat: number,
    initialMessage?: string,
    title?: string,
  ): Promise<Conversation> {
    const member = await this.getMemberBySeat(memberSeat);
    if (!member) {
      throw new Error("No member found at the requested seat");
    }

    const identity = await this.resolveIdentity(member.agentId);

    return this.insertConversation({
      type: "direct",
      title: title ?? `Direct: ${identity?.name ?? member.agentId}`,
      ownerId,
      participants: [
        { actorType: "owner" as const, actorId: ownerId, role: "owner" as const },
        {
          actorType: "council_member" as const,
          actorId: member.agentId,
          role: "participant" as const,
        },
      ],
      initialMessage: initialMessage
        ? { senderId: ownerId, senderType: "owner" as const, content: initialMessage }
        : undefined,
    });
  }

  async createCouncilWideConversation(
    ownerId: string,
    title: string,
    initialMessage?: string,
  ): Promise<Conversation> {
    const occupiedMembers = await this.getOccupiedMembers();
    if (occupiedMembers.length === 0) {
      throw new Error("No occupied Council seats available");
    }

    return this.insertConversation({
      type: "council-wide",
      title,
      ownerId,
      participants: [
        { actorType: "owner" as const, actorId: ownerId, role: "owner" as const },
        ...occupiedMembers.map((member) => ({
          actorType: "council_member" as const,
          actorId: member.agentId,
          role: "participant" as const,
        })),
      ],
      initialMessage: initialMessage
        ? { senderId: ownerId, senderType: "owner" as const, content: initialMessage }
        : undefined,
    });
  }

  private async insertConversation(input: {
    type: "direct" | "council-wide";
    title: string;
    ownerId: string;
    participants: { actorType: ActorType; actorId: string; role: "owner" | "participant" }[];
    initialMessage?: { senderId: string; senderType: ActorType; content: string };
  }): Promise<Conversation> {
    const conversationId = randomUUID();
    const now = new Date();

    const conversation: NewConversation = {
      id: conversationId,
      type: input.type,
      title: input.title,
      ownerId: input.ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(conversations).values(conversation);

    const participants: NewConversationParticipant[] = input.participants.map((p) => ({
      id: randomUUID(),
      conversationId,
      actorType: p.actorType,
      actorId: p.actorId,
      joinedAt: now,
    }));

    await db.insert(conversationParticipants).values(participants);

    if (input.initialMessage) {
      await this.addMessage({
        conversationId,
        senderId: input.initialMessage.senderId,
        senderType: input.initialMessage.senderType,
        content: input.initialMessage.content,
        messageType: "text",
      });
    }

    return {
      id: conversationId,
      type: input.type,
      title: input.title,
      ownerId: input.ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
  }

  /**
   * Create a direct conversation for a member, or return the existing active
   * one between this owner and member. Lets the frontend reuse a thread.
   */
  async getOrCreateDirectConversation(
    ownerId: string,
    memberSeat: number,
    title?: string,
    initialMessage?: string,
  ): Promise<Conversation> {
    const member = await this.getMemberBySeat(memberSeat);
    if (!member) {
      throw new Error("No member found at the requested seat");
    }

    const existing = await db
      .select({ conversation: conversations })
      .from(conversationParticipants)
      .innerJoin(conversations, eq(conversationParticipants.conversationId, conversations.id))
      .where(
        and(
          eq(conversations.type, "direct"),
          eq(conversations.status, "active"),
          eq(conversationParticipants.actorType, "council_member"),
          eq(conversationParticipants.actorId, member.agentId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      return existing[0].conversation;
    }

    return this.createDirectConversation(ownerId, memberSeat, initialMessage, title);
  }

  /**
   * Create a direct conversation for a council member by their agent ID,
   * or return the existing active one between this owner and member.
   */
  async getOrCreateDirectConversationByAgentId(
    ownerId: string,
    agentId: string,
    title?: string,
    initialMessage?: string,
  ): Promise<Conversation> {
    const member = await this.getMemberByAgentId(agentId);
    if (!member) {
      throw new Error("No member found for the requested agent");
    }

    const existing = await db
      .select({ conversation: conversations })
      .from(conversationParticipants)
      .innerJoin(conversations, eq(conversationParticipants.conversationId, conversations.id))
      .where(
        and(
          eq(conversations.type, "direct"),
          eq(conversations.status, "active"),
          eq(conversationParticipants.actorType, "council_member"),
          eq(conversationParticipants.actorId, member.agentId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      return existing[0].conversation;
    }

    return this.createDirectConversation(ownerId, member.seat, initialMessage, title ?? undefined);
  }

  async addMessage(message: Omit<NewMessage, "id" | "createdAt" | "updatedAt">): Promise<Message> {
    const now = new Date();
    const newMessage: NewMessage = {
      ...message,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      metadata: message.metadata ?? null,
      replyToId: message.replyToId ?? null,
    } as NewMessage;

    await db.insert(messages).values(newMessage);

    await db
      .update(conversations)
      .set({ updatedAt: now })
      .where(eq(conversations.id, message.conversationId));

    return {
      id: newMessage.id,
      conversationId: newMessage.conversationId,
      senderId: newMessage.senderId,
      senderType: newMessage.senderType,
      content: newMessage.content,
      messageType: newMessage.messageType ?? "text",
      metadata: newMessage.metadata ?? null,
      replyToId: newMessage.replyToId ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Validate that the sender is a participant of the conversation (or the
   * system actor). Throws when the sender has no standing.
   */
  async assertSenderIsParticipant(
    conversationId: string,
    senderId: string,
    senderType: ActorType,
  ): Promise<void> {
    const participants = await this.getConversationParticipants(conversationId);
    const isParticipant = participants.some(
      (p) => p.actorType === senderType && p.actorId === senderId,
    );
    if (!isParticipant) {
      throw new Error("Sender is not a participant of this conversation");
    }
  }

  // ---------------------------------------------------------------------------
  // Queries
  // ---------------------------------------------------------------------------

  async getConversationMessages(conversationId: string, limit?: number): Promise<Message[]> {
    const query = db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));

    if (limit) {
      return query.limit(limit);
    }

    return query;
  }

  async getConversationById(conversationId: string): Promise<Conversation | null> {
    const rows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);
    return rows[0] ?? null;
  }

  async getConversationsByOwner(ownerId: string): Promise<Conversation[]> {
    return db
      .select()
      .from(conversations)
      .where(eq(conversations.ownerId, ownerId))
      .orderBy(desc(conversations.createdAt));
  }

  async getConversationParticipants(conversationId: string): Promise<ConversationParticipant[]> {
    return db
      .select()
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversationId));
  }

  async getCouncilWideConversations(): Promise<Conversation[]> {
    return db
      .select()
      .from(conversations)
      .where(eq(conversations.type, "council-wide"))
      .orderBy(desc(conversations.createdAt));
  }

  async getMemberBySeat(seat: number): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, seat))
      .limit(1);
    return rows[0] ?? null;
  }

  async getMemberByAgentId(agentId: string): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, agentId))
      .limit(1);
    return rows[0] ?? null;
  }

  async getOccupiedMembers(): Promise<CouncilMember[]> {
    return db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.active, true))
      .orderBy(asc(councilMembers.seat));
  }

  /**
   * Resolve a Council identity for an agentId. Falls back from the static
   * identity registry to persisted council_members data so newly appointed
   * members (not in the static registry) can participate.
   *
   * Returns null if no identity exists anywhere — caller must handle missing
   * identity by creating a persisted failure state, not leaving execution stuck.
   */
  async resolveIdentity(agentId: string): Promise<{
    seat: number;
    name: string;
    title: string;
    role: "permanent-founder" | "at-large";
    agentId: string;
    persona: string;
    communicationStyle: string;
    coreValues: string[];
    expertise: string[];
    decisionApproach: string;
  } | null> {
    // 1. Check the static identity registry first (permanent founders)
    const staticIdentity = getStaticIdentityByAgentId(agentId);
    if (staticIdentity) return staticIdentity;

    // 2. Fall back to persisted council_members data (newly appointed members)
    const member = await this.getMemberByAgentId(agentId);
    if (!member) return null;

    // 3. Try to enrich with candidate identity data (for dynamic appointees)
    const candidate = await db
      .select()
      .from(candidates)
      .where(eq(candidates.agentId, agentId))
      .limit(1);
    const cand = candidate[0];

    const parseJson = (val: unknown): string[] => {
      if (Array.isArray(val)) return val as string[];
      if (typeof val === "string") {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) return parsed as string[];
        } catch {
          // fall through
        }
      }
      return [];
    };

    return {
      seat: member.seat,
      name: member.agentId,
      title:
        member.role === "permanent-founder"
          ? "Council Member (Founder)"
          : "Council Member (At-Large)",
      role: member.role,
      agentId: member.agentId,
      persona: cand?.persona ?? "Appointed Council member.",
      communicationStyle: cand?.communicationStyle ?? "Standard council member communication.",
      coreValues: cand?.coreValues ? parseJson(cand.coreValues) : [],
      expertise: cand?.expertise ? parseJson(cand.expertise) : [],
      decisionApproach: cand?.decisionApproach ?? "Consensus-driven decision making.",
    };
  }

  // ---------------------------------------------------------------------------
  // Discussion lifecycle (persistent; survives restart)
  // ---------------------------------------------------------------------------

  async startDiscussion(conversationId: string, maxTurns?: number): Promise<DiscussionState> {
    const conversation = await this.getConversationById(conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }
    if (conversation.type !== "council-wide") {
      throw new Error(`Discussion requires a council-wide conversation`);
    }
    if (conversation.status !== "active") {
      throw new Error(`Conversation ${conversationId} is not active`);
    }

    const existing = await this.getDiscussionState(conversationId);
    if (existing && (existing.status === "running" || existing.status === "pending")) {
      throw new Error(`Discussion ${conversationId} is already ${existing.status}`);
    }

    // Reset the startup recovery flag - a running discussion means recovery
    // should be re-enabled for the next restart.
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

    const members = await this.getOccupiedMembers();
    const participantAgentIds = members.map((m) => m.agentId);

    const state: NewDiscussion = {
      conversationId,
      status: "running",
      currentTurn: 0,
      maxTurns: maxTurns ?? this.config.maxTurns,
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

    this.resumableDiscussions.add(conversationId);
    void this.processNextTurn(conversationId);

    return this.toDiscussionState(state);
  }

  async cancelDiscussion(conversationId: string): Promise<void> {
    const state = await this.getDiscussionState(conversationId);
    if (!state) {
      throw new Error(`Discussion ${conversationId} not found`);
    }

    await db
      .update(discussions)
      .set({ status: "cancelled", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(discussions.conversationId, conversationId));

    this.resumableDiscussions.delete(conversationId);

    // Cancel queued/running executions for this conversation.
    const rows = await db
      .select()
      .from(executions)
      .where(eq(executions.conversationId, conversationId));

    for (const row of rows) {
      if (row.status === "queued" || row.status === "running") {
        await this.cancelExecution(row.id);
      }
    }

    await db
      .update(conversations)
      .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));

    // Set recovery flag to true when no more running discussions exist
    await this.maybeSetRecoveryFlag();
  }

  async restartDiscussion(conversationId: string): Promise<void> {
    const conversation = await this.getConversationById(conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }
    if (conversation.type !== "council-wide") {
      throw new Error(`Discussion requires a council-wide conversation`);
    }

    // Cancel any existing executions for this discussion
    const existingExecutions = await db
      .select()
      .from(executions)
      .where(eq(executions.conversationId, conversationId));

    for (const exec of existingExecutions) {
      if (exec.status === "queued" || exec.status === "running") {
        await this.cancelExecution(exec.id);
      }
    }

    // Reset discussion state to pending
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

  async getDiscussionState(conversationId: string): Promise<DiscussionState | null> {
    const rows = await db
      .select()
      .from(discussions)
      .where(eq(discussions.conversationId, conversationId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    return {
      conversationId: row.conversationId,
      status: row.status,
      currentTurn: row.currentTurn,
      maxTurns: row.maxTurns,
      participantAgentIds: this.parseParticipants(row.participantActorIds),
      currentSpeakerIndex: row.currentSpeakerIndex,
      lastMessageId: row.lastMessageId ?? undefined,
      startedAt: row.startedAt ?? undefined,
      completedAt: row.completedAt ?? undefined,
      failureReason: row.failureReason ?? undefined,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  /**
   * Resume discussions that were left in "running" state by an application restart.
   * This must be called explicitly at startup, not from GET listing endpoints.
   * Uses SQLite as the authoritative source of discussion state.
   * Also recovers direct-message executions that were in progress.
   */
  async resumeInterruptedDiscussions(): Promise<string[]> {
    const rows = await db.select().from(discussions).where(eq(discussions.status, "running"));
    const resumed: string[] = [];

    for (const row of rows) {
      // Check for stuck "running" executions that may have died with the old process
      const stuckExecutions = await db
        .select()
        .from(executions)
        .where(
          and(eq(executions.conversationId, row.conversationId), eq(executions.status, "running")),
        );

      // Cancel stuck executions - they were killed when the process died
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

      // Resume the discussion loop from the last persisted state
      // The discussion state tells us:
      // - currentTurn: what turn we're on
      // - currentSpeakerIndex: which member should speak next
      // - lastMessageId: the last message to continue from
      // Only council-wide discussions use the turn loop; direct-message executions
      // are recovered by re-dispatching the last execution.
      if (row.status === "running") {
        this.resumableDiscussions.add(row.conversationId);
        void this.processNextTurn(row.conversationId);
      } else {
        // Direct conversation: re-dispatch the last execution if it exists
        const lastExec = await db
          .select()
          .from(executions)
          .where(eq(executions.conversationId, row.conversationId))
          .orderBy(desc(executions.createdAt))
          .limit(1);
        if (lastExec[0] && lastExec[0].status !== "completed" && lastExec[0].status !== "failed") {
          await this.runExecution(lastExec[0].id, lastExec[0].memberId as string);
        }
      }
      resumed.push(row.conversationId);
    }

    return resumed;
  }

  /**
   * Safe startup recovery: resumes interrupted discussions exactly once.
   * Guarded against multiple concurrent calls and repeated initialization.
   * Uses durable system_state table so failed recovery can be retried on next restart.
   */
  async startupRecovery(): Promise<string[]> {
    // In-memory fast-path guard (prevents multiple calls in same process)
    if (this.startupRecoveryDone) return [];

    // Durable guard: check if recovery already completed successfully
    const existing = await db
      .select()
      .from(systemState)
      .where(eq(systemState.key, "startup_recovery_done"))
      .limit(1);
    const row = existing[0];
    if (row && row.value === "true") {
      this.startupRecoveryDone = true;
      return [];
    }

    try {
      const resumed = await this.resumeInterruptedDiscussions();
      // Mark durable success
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
      this.startupRecoveryDone = true;
      return resumed;
    } catch (error) {
      // On failure, do NOT set the durable flag; allow retry on next startup
      this.startupRecoveryDone = false;
      throw error;
    }
  }
  // pre-stringified array for databases written by older builds.
  private parseParticipants(value: unknown): string[] {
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

  private toDiscussionState(row: NewDiscussion): DiscussionState {
    return {
      conversationId: row.conversationId,
      status: row.status as DiscussionState["status"],
      currentTurn: row.currentTurn ?? 0,
      maxTurns: row.maxTurns ?? this.config.maxTurns,
      participantAgentIds: this.parseParticipants(row.participantActorIds),
      currentSpeakerIndex: row.currentSpeakerIndex ?? 0,
      lastMessageId: row.lastMessageId ?? undefined,
      startedAt: row.startedAt ?? undefined,
      completedAt: row.completedAt ?? undefined,
      failureReason: row.failureReason ?? undefined,
      createdAt: row.createdAt ?? new Date(),
      updatedAt: row.updatedAt ?? new Date(),
    };
  }

  // ---------------------------------------------------------------------------
  // Execution lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Create a queued execution record for a member to respond to a message,
   * then dispatch it immediately. Returns the persisted record.
   *
   * Duplicate dispatch for the same member + triggering message is prevented
   * atomically at the database level: the insert is guarded by the unique
   * index on (member_id, triggering_message_id) for active executions. If a
   * concurrent request already won the insert, this call returns its record
   * instead of creating a second invocation.
   *
   * The runtime invocation is dispatched asynchronously (callers receive the
   * queued record without waiting). Completion can be awaited via
   * awaitExecution(executionId); the outcome is persisted to the record by
   * runExecution, so callers polling the database always reach a terminal
   * state, including after a restart.
   */
  async startExecutionFromMessage(input: {
    conversationId: string;
    memberId: string;
    triggeringMessageId: string;
    inputContext?: Record<string, unknown>;
    timeoutMs?: number;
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

    const identity = await this.resolveIdentity(councilMember.agentId);
    if (!identity) {
      // Missing runtime identity: create a persisted failure state, not leave
      // execution stuck. The message is kept free of internal IDs.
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
        timeoutMs: input.timeoutMs ?? this.config.defaultTimeoutMs,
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
      timeoutMs: input.timeoutMs ?? this.config.defaultTimeoutMs,
      inputContext: JSON.stringify(input.inputContext ?? {}),
    };

    // Atomic duplicate prevention: attempt the insert and let the database
    // unique index on (member_id, triggering_message_id) arbitrate concurrent
    // dispatch. On violation, return the existing active record instead of
    // creating a second invocation.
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
          return this.toExecutionRecord(existingRow);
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
      timeoutMs: input.timeoutMs ?? this.config.defaultTimeoutMs,
      retryCount: 0,
      maxRetries: 3,
      createdAt: now,
      updatedAt: now,
    };

    // Dispatch without blocking the response. Track the promise so callers
    // can await completion via awaitExecution(); runExecution persists the
    // outcome and swallows errors, so this never rejects unhandled.
    const completion = this.runExecution(executionId, identity.agentId)
      .then(() => {
        inFlightExecutions.delete(executionId);
      })
      .catch(() => {
        inFlightExecutions.delete(executionId);
      });
    inFlightExecutions.set(executionId, completion);

    return record;
  }

  /**
   * Wait for an execution to reach a terminal state (completed / failed /
   * cancelled). If the invocation is still in flight in this process, awaits
   * the tracked promise; otherwise falls back to polling the database, which
   * survives restarts because persisted rows are the source of truth.
   */
  async awaitExecution(
    executionId: string,
    options: { timeoutMs?: number } = {},
  ): Promise<ExecutionRecord> {
    const inFlight = inFlightExecutions.get(executionId);
    const waitForCompletion = inFlight
      ? Promise.resolve(inFlight)
      : this.pollToTerminal(executionId).then(() => undefined);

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
    const record = await this.getExecutionById(executionId);
    if (!record) throw new Error(`Execution ${executionId} not found`);
    return record;
  }

  private async pollToTerminal(
    executionId: string,
    options: { timeoutMs?: number } = {},
  ): Promise<void> {
    const maxWait = options.timeoutMs ?? 30000; // default 30s poll cap
    const deadline = Date.now() + maxWait;
    while (true) {
      const record = await this.getExecutionById(executionId);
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

  /**
   * Persisted execution for a member responding to the latest message in a
   * conversation. Completes the direct-communication message-response cycle.
   */
  async dispatchResponse(
    conversationId: string,
    memberId: string,
    timeoutMs?: number,
  ): Promise<ExecutionRecord> {
    const last = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(1);
    const triggeringMessage = last[0];
    if (!triggeringMessage) {
      throw new Error(`Conversation ${conversationId} has no messages to respond to`);
    }

    return this.startExecutionFromMessage({
      conversationId,
      memberId,
      triggeringMessageId: triggeringMessage.id,
      timeoutMs,
    });
  }

  async cancelExecution(
    executionId: string,
    options: { callerId?: string; callerType?: ActorType } = {},
  ): Promise<void> {
    const record = await this.getExecutionById(executionId);
    if (!record) {
      throw new Error(`Execution ${executionId} not found`);
    }

    // Access check: the execution must belong to a conversation that exists
    // and is still accessible. Only active conversations can be cancelled;
    // a caller cannot cancel executions in a closed or missing conversation.
    const conversation = await this.getConversationById(record.conversationId);
    if (!conversation) {
      throw new Error(`Execution ${executionId} references a missing conversation`);
    }
    if (conversation.status !== "active") {
      throw new Error(`Cannot cancel execution in a ${conversation.status} conversation`);
    }

    // Caller standing: if a caller identity is provided, verify they are a
    // participant of the execution's conversation. Without authN middleware
    // this is informational; once authN is wired, callers must pass their
    // identity and it will be enforced.
    if (options.callerId && options.callerType) {
      const participants = await this.getConversationParticipants(record.conversationId);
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
      return; // Terminal state; nothing to cancel.
    }

    // Kill the running child process via the abort signal; the runtime
    // resolves with errorType "cancelled" when the process dies.
    cancelControllers.get(executionId)?.abort();

    // Wait for the process to actually exit before persisting cancelled state.
    // This ensures the database doesn't report termination before the child
    // process has truly exited, preventing race conditions with in-flight execs.
    await new Promise<void>((resolve) => {
      let done = false;
      const checkExit = async () => {
        const r = await this.getExecutionById(executionId);
        if (!r) {
          done = true;
          resolve();
          return;
        }
        if (r.status === "cancelled") {
          done = true;
          resolve();
          return;
        }
        setTimeout(checkExit, 100);
        if (done) return;
      };
      checkExit();
    });

    await db
      .update(executions)
      .set({ status: "cancelled", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(executions.id, executionId));
  }

  async getExecutionById(executionId: string): Promise<ExecutionRecord | null> {
    // Persistent storage is the source of truth, including after restart.
    const rows = await db.select().from(executions).where(eq(executions.id, executionId)).limit(1);
    const row = rows[0];
    return row ? this.toExecutionRecord(row) : null;
  }

  async getExecutionHistory(conversationId: string): Promise<ExecutionRecord[]> {
    const rows = await db
      .select()
      .from(executions)
      .where(eq(executions.conversationId, conversationId))
      .orderBy(asc(executions.createdAt));

    return rows.map((row) => this.toExecutionRecord(row));
  }

  /**
   * All executions, newest first. Replaces the previous unconditional
   * empty-array response for GET /api/council/executions.
   */
  async getAllExecutions(limit = 100): Promise<ExecutionRecord[]> {
    const rows = await db
      .select()
      .from(executions)
      .orderBy(desc(executions.createdAt))
      .limit(limit);

    return rows.map((row) => this.toExecutionRecord(row));
  }

  private toExecutionRecord(row: typeof executions.$inferSelect): ExecutionRecord {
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

  // ---------------------------------------------------------------------------
  // Turn loop
  // ---------------------------------------------------------------------------

  private async processNextTurn(conversationId: string): Promise<void> {
    const state = await this.getDiscussionState(conversationId);
    if (!state || state.status !== "running") return;

    if (state.currentTurn >= state.maxTurns) {
      await this.completeDiscussion(conversationId);
      return;
    }

    const agentId =
      state.participantAgentIds[state.currentSpeakerIndex % state.participantAgentIds.length];
    if (!agentId) {
      await this.completeDiscussion(conversationId);
      return;
    }

    const member = await this.getMemberByAgentId(agentId);
    if (!member) {
      throw new Error("Discussion participant has no council membership record");
    }

    const identity = await this.resolveIdentity(agentId);
    if (!identity) {
      // Missing runtime identity: mark discussion as failed (persisted state).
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

    const triggeringMessage = await this.getLastMessage(conversationId);
    if (!triggeringMessage) {
      await this.completeDiscussion(conversationId);
      return;
    }

    // Create a queued execution record, then run it.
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
      timeoutMs: this.config.defaultTimeoutMs,
      inputContext: JSON.stringify({ discussion: true, turn: state.currentTurn }),
    };
    // Atomic duplicate prevention: the unique index on (member_id,
    // triggering_message_id) for active rows arbitrates concurrent dispatch.
    // If a duplicate active execution already exists, skip re-dispatch.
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
          await this.runExecution(existing[0].id, agentId);
          return;
        }
      }
      throw error;
    }

    // Persist the pointer so the current speaker survives restart.
    await db
      .update(discussions)
      .set({
        lastMessageId: triggeringMessage.id,
        updatedAt: new Date(),
      })
      .where(eq(discussions.conversationId, conversationId));

    await this.runExecution(executionId, agentId);
  }

  /**
   * Run one execution: mark running, invoke the runtime, persist the outcome.
   * A failed execution does not erase previously persisted responses.
   */
  private async runExecution(executionId: string, agentId: string): Promise<void> {
    if (runningExecutions.has(executionId)) return; // already dispatched

    // Enforce maxConcurrentExecutions: wait for a slot if at capacity.
    while (runningExecutions.size >= this.config.maxConcurrentExecutions) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    runningExecutions.add(executionId);
    const controller = new AbortController();
    cancelControllers.set(executionId, controller);

    try {
      const rows = await db
        .select()
        .from(executions)
        .where(eq(executions.id, executionId))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error(`Execution ${executionId} record missing`);

      if (row.status !== "queued") return; // cancelled before dispatch

      const startedAt = new Date();
      await db
        .update(executions)
        .set({ status: "running", startedAt, updatedAt: new Date() })
        .where(eq(executions.id, executionId));

      const member = await this.getMemberByAgentId(agentId);
      if (!member) {
        throw new Error("Member for the requested agent not found");
      }
      const identity = await this.resolveIdentity(agentId);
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
        return;
      }

      const conversationHistory = await this.getRecentMessages(
        row.conversationId,
        this.config.maxContextMessages,
      );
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
          timeoutMs: row.timeoutMs,
        },
        abortSignal: controller.signal,
      };

      const result = await this.runtime.invoke(invocation);

      const completedAt = new Date();
      const durationMs = result.durationMs;

      // Cancel wins over a completed result: the abort already killed the
      // child, so never overwrite the cancelled row with a success.
      const cancelledRow = await db
        .select()
        .from(executions)
        .where(eq(executions.id, executionId))
        .limit(1);
      if (cancelledRow[0]?.status === "cancelled") {
        // already persisted by cancelExecution
      } else if (result.success && result.output) {
        const responseMessage = await this.addMessage({
          conversationId: row.conversationId,
          senderId: agentId,
          senderType: "council_member",
          content: result.output,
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

        await this.addMessage({
          conversationId: row.conversationId,
          senderId: "system",
          senderType: "system",
          content: `[Execution failed: ${errorType}] ${safeError}`,
          messageType: "system",
        });
      }

      // Advance the discussion turn if this execution belongs to one.
      await this.advanceDiscussion(row.conversationId);
    } catch (error) {
      // Persist a terminal failure for unexpected errors so callers awaiting
      // completion reach a result instead of a forever-queued record. Keep
      // the persisted message free of internal IDs.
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
    } finally {
      runningExecutions.delete(executionId);
      cancelControllers.delete(executionId);
    }
  }

  private async advanceDiscussion(conversationId: string): Promise<void> {
    const state = await this.getDiscussionState(conversationId);
    if (!state || state.status !== "running") return;
    if (!this.resumableDiscussions.has(conversationId)) return; // direct-message execution

    state.currentTurn += 1;
    state.currentSpeakerIndex += 1;

    await db
      .update(discussions)
      .set({
        currentTurn: state.currentTurn,
        currentSpeakerIndex: state.currentSpeakerIndex,
        updatedAt: new Date(),
      })
      .where(eq(discussions.conversationId, conversationId));

    if (state.currentTurn >= state.maxTurns) {
      await this.completeDiscussion(conversationId);
      return;
    }

    // Small delay so the loop does not recurse synchronously to completion.
    setTimeout(() => {
      void this.processNextTurn(conversationId);
    }, 100);
  }

  private async completeDiscussion(conversationId: string): Promise<void> {
    await db
      .update(discussions)
      .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(discussions.conversationId, conversationId));

    await db
      .update(conversations)
      .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));

    this.resumableDiscussions.delete(conversationId);

    // Set recovery flag to true when no more running discussions exist
    await this.maybeSetRecoveryFlag();
  }

  /** Check if any discussions are still running; if not, set recovery flag to true. */
  private async maybeSetRecoveryFlag(): Promise<void> {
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

  private async getLastMessage(conversationId: string): Promise<Message | null> {
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getRecentMessages(conversationId: string, limit: number): Promise<Message[]> {
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);
    return rows.reverse();
  }
}

export const orchestrationEngine = new CouncilOrchestrationEngine();
