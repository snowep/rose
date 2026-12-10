import { GET } from "@/app/api/council/conversations/[conversationId]/messages/route";
import { db } from "@/db";
import { conversationParticipants, conversations, messages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

const OWNER_ID = "owner-principal";

async function createMessage(
  conversationId: string,
  senderId: string,
  senderType: "owner" | "council_member" | "system",
  content: string,
) {
  const [row] = await db
    .insert(messages)
    .values({
      id: `msg-${randomId()}`,
      conversationId,
      senderId,
      senderType,
      content,
      messageType: "text",
      metadata: null,
      replyToId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();
  return row;
}

function randomId() {
  return Math.random().toString(36).slice(2);
}

describe("GET /api/council/conversations/[conversationId]/messages access control", () => {
  it("returns 404 for a missing conversation", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/council/conversations/conv-does-not-exist/messages"),
      { params: Promise.resolve({ conversationId: "conv-does-not-exist" }) },
    );
    expect(response.status).toBe(404);
  });

  it("returns 200 and messages for an authorized participant", async () => {
    const [conversation] = await db
      .insert(conversations)
      .values({
        id: `conv-${randomId()}`,
        type: "direct",
        title: "Authorized conversation",
        ownerId: OWNER_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    if (!conversation) {
      throw new Error("conversation insert failed");
    }

    await db.insert(conversationParticipants).values({
      id: `participant-${randomId()}`,
      conversationId: conversation.id,
      actorId: OWNER_ID,
      actorType: "owner",
    });

    await createMessage(conversation.id, OWNER_ID, "owner", "Hello");

    const response = await GET(
      new NextRequest(`http://localhost/api/council/conversations/${conversation.id}/messages`),
      { params: Promise.resolve({ conversationId: conversation.id }) },
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.conversationId).toBe(conversation.id);
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].content).toBe("Hello");

    // Cleanup
    db.delete(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversation.id))
      .run();
    db.delete(messages).where(eq(messages.conversationId, conversation.id)).run();
    db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
  });

  it("returns 403 when the requester is not a participant", async () => {
    const [conversation] = await db
      .insert(conversations)
      .values({
        id: `conv-${randomId()}`,
        type: "direct",
        title: "Other participant conversation",
        ownerId: "someone-else",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    if (!conversation) {
      throw new Error("conversation insert failed");
    }

    await db.insert(conversationParticipants).values({
      id: `participant-${randomId()}`,
      conversationId: conversation.id,
      actorId: "someone-else",
      actorType: "owner",
    });

    const response = await GET(
      new NextRequest(`http://localhost/api/council/conversations/${conversation.id}/messages`),
      { params: Promise.resolve({ conversationId: conversation.id }) },
    );

    expect(response.status).toBe(403);

    // Cleanup
    await db
      .delete(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversation.id))
      .run();
    await db.delete(conversations).where(eq(conversations.id, conversation.id)).run();
  });
});
