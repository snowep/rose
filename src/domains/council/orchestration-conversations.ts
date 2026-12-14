import { db } from "@/db";
import type {
  Conversation,
  ConversationParticipant,
  Message,
  NewConversation,
  NewConversationParticipant,
  NewMessage,
} from "@/db/schema";
import {
  candidates as candidatesTable,
  conversationParticipants,
  conversations,
  councilMembers,
  messages,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getIdentityByAgentId as getStaticIdentityByAgentId } from "./identities";
import { mapDbCouncilMember } from "./mappers";
import type { CouncilMember } from "./types";

export type ActorType = "owner" | "council_member" | "system";

export async function createDirectConversation(
  ownerId: string,
  memberSeat: number,
  initialMessage?: string,
  title?: string,
): Promise<Conversation> {
  const member = await getMemberBySeat(memberSeat);
  if (!member) {
    throw new Error("No member found at the requested seat");
  }

  const identity = await resolveIdentity(member.agentId);

  return insertConversation({
    type: "direct",
    title: title ?? `Direct: ${identity?.name ?? member.agentId}`,
    ownerId,
    participants: [
      { actorType: "owner", actorId: ownerId, role: "owner" },
      {
        actorType: "council_member",
        actorId: member.agentId,
        role: "participant",
      },
    ],
    initialMessage: initialMessage
      ? { senderId: ownerId, senderType: "owner", content: initialMessage }
      : undefined,
  });
}

export async function createCouncilWideConversation(
  ownerId: string,
  title: string,
  initialMessage?: string,
): Promise<Conversation> {
  const occupiedMembers = await getOccupiedMembers();
  if (occupiedMembers.length === 0) {
    throw new Error("No occupied Council seats available");
  }

  return insertConversation({
    type: "council-wide",
    title,
    ownerId,
    participants: [
      { actorType: "owner", actorId: ownerId, role: "owner" },
      ...occupiedMembers.map((member) => ({
        actorType: "council_member" as const,
        actorId: member.agentId,
        role: "participant" as const,
      })),
    ],
    initialMessage: initialMessage
      ? { senderId: ownerId, senderType: "owner", content: initialMessage }
      : undefined,
  });
}

export async function insertConversation(input: {
  type: "direct" | "council-wide";
  title: string;
  ownerId: string;
  participants: {
    actorType: ActorType;
    actorId: string;
    role: "owner" | "participant";
  }[];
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
    await addMessage({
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

export async function getOrCreateDirectConversation(
  ownerId: string,
  memberSeat: number,
  title?: string,
  initialMessage?: string,
): Promise<Conversation> {
  const member = await getMemberBySeat(memberSeat);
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

  return createDirectConversation(ownerId, memberSeat, initialMessage, title);
}

export async function getOrCreateDirectConversationByAgentId(
  ownerId: string,
  agentId: string,
  title?: string,
  initialMessage?: string,
): Promise<Conversation> {
  const member = await getMemberByAgentId(agentId);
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

  return createDirectConversation(ownerId, member.seat, initialMessage, title ?? undefined);
}

export async function addMessage(
  message: Omit<NewMessage, "id" | "createdAt" | "updatedAt">,
): Promise<Message> {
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

export async function assertSenderIsParticipant(
  conversationId: string,
  senderId: string,
  senderType: ActorType,
): Promise<void> {
  const participants = await getConversationParticipants(conversationId);
  const isParticipant = participants.some(
    (p) => p.actorType === senderType && p.actorId === senderId,
  );
  if (!isParticipant) {
    throw new Error("Sender is not a participant of this conversation");
  }
}

export async function getConversationMessages(
  conversationId: string,
  limit?: number,
): Promise<Message[]> {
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

export async function getConversationById(conversationId: string): Promise<Conversation | null> {
  const rows = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getConversationsByOwner(ownerId: string): Promise<Conversation[]> {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.ownerId, ownerId))
    .orderBy(desc(conversations.createdAt));
}

export async function getConversationParticipants(
  conversationId: string,
): Promise<ConversationParticipant[]> {
  return db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, conversationId));
}

export async function getCouncilWideConversations(): Promise<Conversation[]> {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.type, "council-wide"))
    .orderBy(desc(conversations.createdAt));
}

export async function getMemberBySeat(seat: number): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(and(eq(councilMembers.seat, seat), eq(councilMembers.active, true)))
    .limit(1);
  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}

export async function getMemberByAgentId(agentId: string): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(and(eq(councilMembers.agentId, agentId), eq(councilMembers.active, true)))
    .limit(1);
  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}

export async function getOccupiedMembers(): Promise<CouncilMember[]> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true))
    .orderBy(asc(councilMembers.seat));
  return rows.map((row) => mapDbCouncilMember(row));
}

export async function resolveIdentity(agentId: string): Promise<{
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
  const staticIdentity = getStaticIdentityByAgentId(agentId);
  if (staticIdentity) return staticIdentity;

  const member = await getMemberByAgentId(agentId);
  if (!member) return null;

  const candidate = await db
    .select()
    .from(candidatesTable)
    .where(eq(candidatesTable.agentId, agentId))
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

export async function getLastMessage(conversationId: string): Promise<{ id: string } | null> {
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(1);
  return rows[0] ?? null;
}
