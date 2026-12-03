import { db } from "@/db";
import type {
  Conversation,
  ConversationParticipant,
  CouncilMember,
  Message,
  NewConversation,
  NewConversationParticipant,
  NewExecution,
  NewMessage,
} from "@/db/schema";
import {
  conversationParticipants,
  conversations,
  councilMembers,
  executions,
  messages,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getIdentityByAgentId } from "./identities";
import { claudeCodeRuntime, type RuntimeInvocation } from "./runtimeAdapter";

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

export interface DiscussionState {
  conversationId: string;
  status: "pending" | "running" | "completed" | "cancelled" | "failed";
  currentTurn: number;
  maxTurns: number;
  participantAgentIds: string[];
  currentSpeakerIndex: number;
  lastMessageId?: string;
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
  outputMessageId?: string;
}

export class CouncilOrchestrationEngine {
  private config: OrchestrationConfig;
  private activeDiscussions: Map<string, DiscussionState> = new Map();
  private executionQueue: Map<string, ExecutionRecord[]> = new Map();

  constructor(config: Partial<OrchestrationConfig> = {}) {
    this.config = { ...DEFAULT_ORCHESTRATION_CONFIG, ...config };
  }

  async createDirectConversation(
    ownerId: string,
    memberSeat: number,
    initialMessage?: string,
  ): Promise<Conversation> {
    const member = await this.getMemberBySeat(memberSeat);
    if (!member) {
      throw new Error(`No member found at seat ${memberSeat}`);
    }

    const conversationId = randomUUID();
    const now = new Date();

    const conversation: NewConversation = {
      id: conversationId,
      type: "direct",
      title: `Direct: ${member.agentId}`,
      ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(conversations).values(conversation);

    const participants: NewConversationParticipant[] = [
      {
        id: randomUUID(),
        conversationId,
        memberId: member.id,
        role: "participant" as const,
        joinedAt: now,
      },
      {
        id: randomUUID(),
        conversationId,
        memberId: ownerId,
        role: "owner" as const,
        joinedAt: now,
      },
    ];

    await db.insert(conversationParticipants).values(participants);

    if (initialMessage) {
      await this.addMessage({
        conversationId,
        senderId: ownerId,
        senderType: "owner",
        content: initialMessage,
        messageType: "text",
      });
    }

    return {
      id: conversationId,
      type: "direct",
      title: `Direct: ${member.agentId}`,
      ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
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

    const conversationId = randomUUID();
    const now = new Date();

    const conversation: NewConversation = {
      id: conversationId,
      type: "council-wide",
      title,
      ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(conversations).values(conversation);

    const participants: NewConversationParticipant[] = [
      {
        id: randomUUID(),
        conversationId,
        memberId: ownerId,
        role: "owner" as const,
        joinedAt: now,
      },
      ...occupiedMembers.map((member) => ({
        id: randomUUID(),
        conversationId,
        memberId: member.id,
        role: "participant" as const,
        joinedAt: now,
      })),
    ];

    await db.insert(conversationParticipants).values(participants);

    if (initialMessage) {
      await this.addMessage({
        conversationId,
        senderId: ownerId,
        senderType: "owner",
        content: initialMessage,
        messageType: "text",
      });
    }

    const state: DiscussionState = {
      conversationId,
      status: "pending",
      currentTurn: 0,
      maxTurns: this.config.maxTurns,
      participantAgentIds: occupiedMembers.map((m) => m.agentId),
      currentSpeakerIndex: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.activeDiscussions.set(conversationId, state);
    this.executionQueue.set(conversationId, []);

    return {
      id: conversationId,
      type: "council-wide",
      title,
      ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
  }

  async startDiscussion(conversationId: string): Promise<void> {
    const state = this.activeDiscussions.get(conversationId);
    if (!state) {
      throw new Error(`Discussion ${conversationId} not found`);
    }

    state.status = "running";
    state.updatedAt = new Date();
    await this.processNextTurn(conversationId);
  }

  async cancelDiscussion(conversationId: string): Promise<void> {
    const state = this.activeDiscussions.get(conversationId);
    if (!state) {
      throw new Error(`Discussion ${conversationId} not found`);
    }

    state.status = "cancelled";
    state.updatedAt = new Date();

    const queue = this.executionQueue.get(conversationId) || [];
    for (const exec of queue) {
      if (exec.status === "queued" || exec.status === "running") {
        exec.status = "cancelled";
        exec.completedAt = new Date();
        await this.updateExecutionRecord(exec);
      }
    }

    await db
      .update(conversations)
      .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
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

    const msg: Message = {
      id: newMessage.id,
      conversationId: newMessage.conversationId,
      senderId: newMessage.senderId,
      senderType: newMessage.senderType,
      content: newMessage.content,
      messageType: newMessage.messageType ?? "text",
      metadata: newMessage.metadata ?? null,
      replyToId: newMessage.replyToId ?? null,
      createdAt: newMessage.createdAt as Date,
      updatedAt: newMessage.updatedAt as Date,
    };
    return msg;
  }

  async getConversationMessages(conversationId: string, limit?: number): Promise<Message[]> {
    const query = db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);

    if (limit) {
      query.limit(limit);
    }

    return query;
  }

  async getConversationById(conversationId: string): Promise<Conversation | null> {
    const rows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);
    if (rows.length === 0 || !rows[0]) return null;
    const row = rows[0];
    return {
      id: row.id,
      type: row.type,
      title: row.title ?? null,
      ownerId: row.ownerId,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      closedAt: row.closedAt ?? null,
    };
  }

  async getConversationParticipants(conversationId: string): Promise<ConversationParticipant[]> {
    return db
      .select()
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversationId));
  }

  async getMemberBySeat(seat: number): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, seat))
      .limit(1);
    return rows[0] ?? null;
  }

  async getOccupiedMembers(): Promise<CouncilMember[]> {
    return db.select().from(councilMembers).orderBy(councilMembers.seat);
  }

  async getDiscussionState(conversationId: string): Promise<DiscussionState | null> {
    return this.activeDiscussions.get(conversationId) ?? null;
  }

  async startExecutionFromMessage(input: {
    conversationId: string;
    memberId: string;
    triggeringMessageId: string;
    inputContext?: Record<string, unknown>;
    timeoutMs?: number;
  }): Promise<ExecutionRecord> {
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

    await db.insert(executions).values(execution);

    return {
      executionId,
      conversationId: input.conversationId,
      memberId: input.memberId,
      triggeringMessageId: input.triggeringMessageId,
      status: "queued",
      startedAt: undefined,
      completedAt: undefined,
      durationMs: undefined,
      errorMessage: undefined,
      outputMessageId: undefined,
    };
  }

  async cancelExecution(executionId: string): Promise<void> {
    const record = await this.getExecutionById(executionId);
    if (!record) {
      throw new Error(`Execution ${executionId} not found`);
    }

    if (record.status === "cancelled") {
      return; // Already cancelled
    }

    record.status = "cancelled";
    record.completedAt = new Date();

    await db
      .update(executions)
      .set({
        status: "cancelled",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(executions.id, executionId));
  }

  async getCouncilWideConversations(): Promise<
    { id: string; title: string; status: string; createdAt: Date }[]
  > {
    const rows = await db
      .select()
      .from(conversations)
      .where(eq(conversations.type, "council-wide"))
      .orderBy(desc(conversations.createdAt));

    return rows.map((row) => ({
      id: row.id,
      title: row.title ?? "Untitled",
      status: row.status,
      createdAt: row.createdAt,
    }));
  }

  private async getExecutionById(executionId: string): Promise<ExecutionRecord | null> {
    const queue = Array.from(this.executionQueue.values()).flat();
    return queue.find((e) => e.executionId === executionId) ?? null;
  }

  async getExecutionHistory(conversationId: string): Promise<ExecutionRecord[]> {
    const queue = this.executionQueue.get(conversationId);
    if (queue) return queue;

    const rows = await db
      .select()
      .from(executions)
      .where(eq(executions.conversationId, conversationId))
      .orderBy(executions.createdAt);

    return rows.map((row) => ({
      executionId: row.id,
      conversationId: row.conversationId,
      memberId: row.memberId,
      triggeringMessageId: row.triggeringMessageId,
      status: row.status,
      startedAt: row.startedAt ?? undefined,
      completedAt: row.completedAt ?? undefined,
      durationMs: row.durationMs ?? undefined,
      errorMessage: row.errorMessage ?? undefined,
      outputMessageId: row.outputMessageId ?? undefined,
    }));
  }

  private async processNextTurn(conversationId: string): Promise<void> {
    const state = this.activeDiscussions.get(conversationId);
    if (!state || state.status !== "running") return;

    if (state.currentTurn >= state.maxTurns) {
      await this.completeDiscussion(conversationId);
      return;
    }

    const participantAgentIds = state.participantAgentIds;
    if (participantAgentIds.length === 0) {
      await this.completeDiscussion(conversationId);
      return;
    }

    const agentId = participantAgentIds[state.currentSpeakerIndex % participantAgentIds.length];
    if (!agentId) {
      state.currentSpeakerIndex++;
      await this.processNextTurn(conversationId);
      return;
    }
    const identity = getIdentityByAgentId(agentId);
    if (!identity) {
      state.currentSpeakerIndex++;
      await this.processNextTurn(conversationId);
      return;
    }

    const member = await this.getMemberByAgentId(agentId);
    if (!member) {
      state.currentSpeakerIndex++;
      await this.processNextTurn(conversationId);
      return;
    }

    const triggeringMessage = await this.getLastMessage(conversationId);
    if (!triggeringMessage) {
      await this.completeDiscussion(conversationId);
      return;
    }

    const conversationHistory = await this.getRecentMessages(
      conversationId,
      this.config.maxContextMessages,
    );

    const executionId = randomUUID();
    const executionRecord: ExecutionRecord = {
      executionId,
      conversationId,
      memberId: member.id,
      triggeringMessageId: triggeringMessage.id,
      status: "queued",
    };

    const queue = this.executionQueue.get(conversationId) || [];
    queue.push(executionRecord);
    this.executionQueue.set(conversationId, queue);

    await this.createExecutionRecord(executionRecord);

    this.executeTurn(
      executionRecord,
      identity,
      conversationHistory,
      triggeringMessage,
      conversationId,
    );
  }

  private async executeTurn(
    executionRecord: ExecutionRecord,
    identity: ReturnType<typeof getIdentityByAgentId>,
    conversationHistory: Message[],
    triggeringMessage: Message,
    conversationId: string,
  ): Promise<void> {
    if (!identity) {
      await this.failExecution(executionRecord, "Identity not found");
      return;
    }

    executionRecord.status = "running";
    executionRecord.startedAt = new Date();
    await this.updateExecutionRecord(executionRecord);

    const invocation: RuntimeInvocation = {
      agentId: identity.agentId,
      identity: {
        name: identity.name,
        title: identity.title,
        seat: identity.seat,
        role: identity.role,
        divisionId: identity.divisionId,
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
        id: triggeringMessage.id,
        content: triggeringMessage.content,
        senderId: triggeringMessage.senderId,
        senderType: triggeringMessage.senderType,
      },
      context: {
        conversationId,
        executionId: executionRecord.executionId,
        maxTokens: 4096,
        timeoutMs: this.config.defaultTimeoutMs,
      },
    };

    const result = await claudeCodeRuntime.invoke(invocation);

    executionRecord.completedAt = new Date();
    executionRecord.durationMs = result.durationMs;

    if (result.success && result.output) {
      const responseMessage = await this.addMessage({
        conversationId,
        senderId: identity.agentId,
        senderType: "council_member",
        content: result.output,
        messageType: "text",
      });

      executionRecord.status = "completed";
      executionRecord.outputMessageId = responseMessage.id;
    } else {
      executionRecord.status = "failed";
      executionRecord.errorMessage = result.error || "Unknown error";

      await this.addMessage({
        conversationId,
        senderId: "system",
        senderType: "system",
        content: `[Execution failed: ${result.errorType}] ${result.error || "Unknown error"}`,
        messageType: "system",
      });
    }

    await this.updateExecutionRecord(executionRecord);

    const state = this.activeDiscussions.get(conversationId);
    if (state && state.status === "running") {
      state.currentTurn++;
      state.currentSpeakerIndex++;
      state.updatedAt = new Date();

      if (state.currentTurn >= state.maxTurns) {
        await this.completeDiscussion(conversationId);
      } else {
        setTimeout(() => this.processNextTurn(conversationId), 100);
      }
    }
  }

  private async completeDiscussion(conversationId: string): Promise<void> {
    const state = this.activeDiscussions.get(conversationId);
    if (state) {
      state.status = "completed";
      state.updatedAt = new Date();
    }

    await db
      .update(conversations)
      .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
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

  private async getMemberByAgentId(agentId: string): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, agentId))
      .limit(1);
    return rows[0] ?? null;
  }

  private async createExecutionRecord(record: ExecutionRecord): Promise<void> {
    const now = new Date();
    const newExecution: NewExecution = {
      id: record.executionId,
      conversationId: record.conversationId,
      memberId: record.memberId,
      triggeringMessageId: record.triggeringMessageId,
      status: record.status,
      startedAt: record.startedAt,
      completedAt: record.completedAt,
      durationMs: record.durationMs,
      errorMessage: record.errorMessage,
      outputMessageId: record.outputMessageId,
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      maxRetries: 3,
      timeoutMs: this.config.defaultTimeoutMs,
    };
    await db.insert(executions).values(newExecution);
  }

  private async updateExecutionRecord(record: ExecutionRecord): Promise<void> {
    await db
      .update(executions)
      .set({
        status: record.status,
        startedAt: record.startedAt,
        completedAt: record.completedAt,
        durationMs: record.durationMs,
        errorMessage: record.errorMessage,
        outputMessageId: record.outputMessageId,
        updatedAt: new Date(),
      })
      .where(eq(executions.id, record.executionId));
  }

  private async failExecution(record: ExecutionRecord, error: string): Promise<void> {
    record.status = "failed";
    record.errorMessage = error;
    record.completedAt = new Date();
    await this.updateExecutionRecord(record);
  }
}

export const orchestrationEngine = new CouncilOrchestrationEngine();
