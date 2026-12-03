import type { Conversation, Execution, Message } from "@/db/schema";
import { randomUUID } from "node:crypto";
import { persistentCouncilRepository } from "./persistent-repository";
import type { CouncilMember as CouncilMemberType, CouncilSeatNumber } from "./types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "./types";

export interface CreateDirectConversationInput {
  ownerId: string;
  memberId: string;
  title?: string;
}

export interface CreateCouncilWideConversationInput {
  ownerId: string;
  title?: string;
  initialMessage: string;
}

export interface SendMessageInput {
  conversationId: string;
  senderId: string;
  senderType: "owner" | "council_member" | "system";
  content: string;
  messageType?: "text" | "system" | "execution";
  metadata?: Record<string, unknown>;
  replyToId?: string;
}

export interface StartExecutionInput {
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  inputContext: Record<string, unknown>;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface MemberIdentityContext {
  member: CouncilMemberType;
  seatClassification: "permanent_founder" | "replaceable" | "vacant";
  role: "chair" | "at-large";
  responsibilities: string[];
  personality: string;
}

export class CouncilCommunicationService {
  private readonly OWNER_ID = "owner-principal";

  async createDirectConversation(input: CreateDirectConversationInput): Promise<Conversation> {
    const member = await persistentCouncilRepository.getMemberById(input.memberId);
    if (!member) {
      throw new Error(`Member ${input.memberId} not found`);
    }

    const now = new Date();
    const conversation = await persistentCouncilRepository.createConversation({
      id: randomUUID(),
      type: "direct",
      title: input.title ?? `Direct: ${member.agentId}`,
      ownerId: input.ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    });

    await persistentCouncilRepository.addParticipant({
      id: randomUUID(),
      conversationId: conversation.id,
      memberId: member.id,
      role: "participant",
      joinedAt: now,
      leftAt: null,
    });

    await persistentCouncilRepository.addParticipant({
      id: randomUUID(),
      conversationId: conversation.id,
      memberId: this.OWNER_ID,
      role: "owner",
      joinedAt: now,
      leftAt: null,
    });

    return conversation;
  }

  async createCouncilWideConversation(
    input: CreateCouncilWideConversationInput,
  ): Promise<Conversation> {
    const occupiedMembers = await this.getOccupiedMembers();
    if (occupiedMembers.length === 0) {
      throw new Error("No occupied Council seats available for discussion");
    }

    const now = new Date();
    const conversation = await persistentCouncilRepository.createConversation({
      id: randomUUID(),
      type: "council-wide",
      title: input.title ?? "Council-wide Discussion",
      ownerId: input.ownerId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    });

    await persistentCouncilRepository.addParticipant({
      id: randomUUID(),
      conversationId: conversation.id,
      memberId: this.OWNER_ID,
      role: "owner",
      joinedAt: now,
      leftAt: null,
    });

    for (const member of occupiedMembers) {
      await persistentCouncilRepository.addParticipant({
        id: randomUUID(),
        conversationId: conversation.id,
        memberId: member.id,
        role: "participant",
        joinedAt: now,
        leftAt: null,
      });
    }

    await persistentCouncilRepository.createMessage({
      id: randomUUID(),
      conversationId: conversation.id,
      senderId: input.ownerId,
      senderType: "owner",
      content: input.initialMessage,
      messageType: "text",
      metadata: null,
      replyToId: null,
      createdAt: now,
      updatedAt: now,
    });

    return conversation;
  }

  async sendMessage(input: SendMessageInput): Promise<Message> {
    const conversation = await persistentCouncilRepository.getConversation(input.conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${input.conversationId} not found`);
    }

    if (conversation.status !== "active") {
      throw new Error(`Conversation ${input.conversationId} is not active`);
    }

    const now = new Date();
    return persistentCouncilRepository.createMessage({
      id: randomUUID(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      senderType: input.senderType,
      content: input.content,
      messageType: input.messageType ?? "text",
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      replyToId: input.replyToId ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return persistentCouncilRepository.getMessages(conversationId);
  }

  async getConversation(id: string): Promise<Conversation | null> {
    return persistentCouncilRepository.getConversation(id);
  }

  async getConversationsByOwner(ownerId: string): Promise<Conversation[]> {
    return persistentCouncilRepository.getConversationsByOwner(ownerId);
  }

  async getOccupiedMembers(): Promise<CouncilMemberType[]> {
    const allMembers = await persistentCouncilRepository.getMembers();
    return allMembers.filter((m) => COUNCIL_SEATS.includes(m.seat as CouncilSeatNumber));
  }

  async getMemberIdentityContext(memberId: string): Promise<MemberIdentityContext | null> {
    const member = await persistentCouncilRepository.getMemberById(memberId);
    if (!member) return null;

    const isPermanent = PERMANENT_FOUNDER_SEATS.includes(member.seat as CouncilSeatNumber);
    const seatClassification = isPermanent
      ? "permanent_founder"
      : member.termEnd
        ? "replaceable"
        : "vacant";

    const responsibilities = this.getResponsibilities(member.role);
    const personality = this.getPersonality(member.agentId);

    return {
      member,
      seatClassification,
      role: member.role,
      responsibilities,
      personality,
    };
  }

  private getResponsibilities(role: string): string[] {
    switch (role) {
      case "chair":
        return [
          "Preside over Council sessions",
          "Set agenda and facilitate discussions",
          "Ensure quorum and procedural compliance",
          "Break tie votes",
          "Represent Council to the Principal",
        ];
      case "at-large":
        return [
          "Provide independent counsel",
          "Participate in all deliberations",
          "Vote on all Council matters",
          "Champion special initiatives",
        ];
      default:
        return [];
    }
  }

  private getPersonality(agentId: string): string {
    const personalities: Record<string, string> = {
      "agent-council-chair":
        "Steve Jobs — Visionary perfectionist. Demands clarity, simplicity, and revolutionary thinking. Impatient with mediocrity. Speaks with absolute conviction.",
      "agent-eng-head":
        "Virgil Abloh — Cultural engineer. Bridges art, technology, and commerce. Speaks in concepts, not specs. Values 'disenchantment' over perfection.",
      "agent-res-head":
        "Shawn Stüssy — Authentic originator. Anti-establishment by nature. Values substance over hype. Speaks from lived experience, not theory.",
      "agent-des-head":
        "G-Dragon (Kwon Ji-yong) — Boundary-breaking icon. Fuses music, fashion, and culture. Unpredictable, trend-setting, fiercely creative.",
      "agent-ops-head":
        "Operations Head — Pragmatic executor. Translates vision into reality. Values reliability, process, and measurable outcomes.",
      "agent-str-head":
        "Strategy Head — Long-term architect. Sees patterns others miss. Values positioning, leverage, and sustainable advantage.",
      "agent-gov-head":
        "Governance Head — Constitutional guardian. Protects institutional integrity. Values precedent, fairness, and rule of law.",
      "agent-atlarge-1":
        "At-Large 1 — Independent voice. No institutional loyalty. Calls it as they see it.",
      "agent-atlarge-2":
        "At-Large 2 — Independent voice. No institutional loyalty. Calls it as they see it.",
      "agent-atlarge-3":
        "At-Large 3 — Independent voice. No institutional loyalty. Calls it as they see it.",
      "agent-atlarge-4":
        "At-Large 4 — Independent voice. No institutional loyalty. Calls it as they see it.",
    };
    return personalities[agentId] ?? "Council member — Independent counsel to the Principal.";
  }

  async createExecution(input: StartExecutionInput): Promise<Execution> {
    const now = new Date();
    return persistentCouncilRepository.createExecution({
      id: randomUUID(),
      conversationId: input.conversationId,
      memberId: input.memberId,
      triggeringMessageId: input.triggeringMessageId,
      status: "queued",
      inputContext: JSON.stringify(input.inputContext),
      timeoutMs: input.timeoutMs ?? 120000,
      maxRetries: input.maxRetries ?? 3,
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
      outputMessageId: null,
      errorMessage: null,
      startedAt: null,
      completedAt: null,
      durationMs: null,
    });
  }

  async updateExecutionStatus(
    executionId: string,
    status: "queued" | "running" | "completed" | "failed" | "cancelled",
    outputMessageId?: string,
    errorMessage?: string,
  ): Promise<void> {
    const now = Date.now();
    const update: {
      status: "queued" | "running" | "completed" | "failed" | "cancelled";
      outputMessageId?: string | null;
      errorMessage?: string | null;
      completedAt?: Date;
      durationMs?: number;
    } = { status };

    if (outputMessageId) update.outputMessageId = outputMessageId;
    if (errorMessage) update.errorMessage = errorMessage;
    if (status === "completed" || status === "failed" || status === "cancelled") {
      update.completedAt = new Date(now);
      const execution = await persistentCouncilRepository.getExecution(executionId);
      if (execution && execution.startedAt) {
        const startedAtMs = execution.startedAt.getTime();
        update.durationMs = now - startedAtMs;
      }
    }

    await persistentCouncilRepository.updateExecution(executionId, update);
  }

  async startExecution(executionId: string): Promise<void> {
    await this.updateExecutionStatus(executionId, "running");
    const execution = await persistentCouncilRepository.getExecution(executionId);
    if (execution && !execution.startedAt) {
      await persistentCouncilRepository.updateExecution(executionId, {
        startedAt: new Date(),
      });
    }
  }

  async getExecutionsByConversation(conversationId: string): Promise<Execution[]> {
    return persistentCouncilRepository.getExecutionsByConversation(conversationId);
  }

  async getExecution(id: string): Promise<Execution | null> {
    return persistentCouncilRepository.getExecution(id);
  }
}

export const councilCommunicationService = new CouncilCommunicationService();
