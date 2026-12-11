import { POST } from "@/app/api/council/executions/[id]/retry/route";
import { db } from "@/db";
import {
  candidates,
  conversationParticipants,
  conversations,
  councilMembers,
  councilSeats,
  executions,
  messages,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const OWNER_ID = "owner-principal";

async function seedSeats() {
  for (let i = 1; i <= 11; i++) {
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent: i <= 4,
        role: i <= 4 ? "permanent-founder" : "at-large",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .run();
  }
}

async function createMember(seat: number, agentId: string, role: "permanent-founder" | "at-large") {
  const [row] = await db
    .insert(councilMembers)
    .values({
      id: `member-${Math.random().toString(36).slice(2)}`,
      seat,
      role,
      agentId,
      termStart: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();
  if (!row) throw new Error("member insert failed");
  return row;
}

async function createConversation(
  id: string,
  title: string,
  ownerId: string,
  participants: Array<{ actorId: string; actorType: "owner" | "council_member" | "system" }>,
) {
  const [row] = await db
    .insert(conversations)
    .values({
      id,
      type: "direct",
      title,
      ownerId,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();
  if (!row) throw new Error("conversation insert failed");

  for (const p of participants) {
    await db.insert(conversationParticipants).values({
      id: `participant-${Math.random().toString(36).slice(2)}`,
      conversationId: row.id,
      actorId: p.actorId,
      actorType: p.actorType,
    });
  }

  return row;
}

async function createMessage(
  conversationId: string,
  senderId: string,
  senderType: "owner" | "council_member" | "system",
  content: string,
) {
  const [row] = await db
    .insert(messages)
    .values({
      id: `msg-${Math.random().toString(36).slice(2)}`,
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
  if (!row) throw new Error("message insert failed");
  return row;
}

async function createFailedExecution(
  conversationId: string,
  memberId: string,
  triggeringMessageId: string,
) {
  const [row] = await db
    .insert(executions)
    .values({
      id: `exec-${Math.random().toString(36).slice(2)}`,
      conversationId,
      memberId,
      triggeringMessageId,
      status: "failed",
      timeoutMs: 30000,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();
  if (!row) throw new Error("execution insert failed");
  return row;
}

function randomId() {
  return Math.random().toString(36).slice(2);
}

function getMember(memberRows: { id: string }[]) {
  const member = memberRows[0];
  if (!member) throw new Error("member not found");
  return member;
}

describe("POST /api/council/executions/[id]/retry access control", () => {
  beforeAll(async () => {
    await seedSeats();
    await createMember(4, "agent-kwon-ji-yong", "permanent-founder");
    await createMember(5, "agent-test-at-large", "at-large");
  });

  afterAll(() => {
    db.delete(executions).run();
    db.delete(messages).run();
    db.delete(conversationParticipants).run();
    db.delete(conversations).run();
    db.delete(councilMembers).run();
    db.delete(candidates).run();
    db.delete(councilSeats).run();
  });

  it("returns 404 for a missing execution", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/council/executions/nonexistent/retry"),
      { params: Promise.resolve({ id: "nonexistent" }) },
    );
    expect(response.status).toBe(404);
  });

  it("returns 403 when the requester is not a participant", async () => {
    const conversation = await createConversation(
      `conv-retry-nonparticipant-${randomId()}`,
      "Non-participant conversation",
      "someone-else",
      [{ actorId: "someone-else", actorType: "owner" }],
    );

    const memberRows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, 4))
      .limit(1)
      .all();
    const member = getMember(memberRows);

    const msg = await createMessage(conversation.id, OWNER_ID, "owner", "Hello");
    const exec = await createFailedExecution(conversation.id, member.id, msg.id);

    const response = await POST(
      new NextRequest(`http://localhost/api/council/executions/${exec.id}/retry`),
      { params: Promise.resolve({ id: exec.id }) },
    );

    expect(response.status).toBe(403);
  });

  it("returns 400 when the execution is not failed", async () => {
    const conversation = await createConversation(
      `conv-retry-notfailed-${randomId()}`,
      "Not failed conversation",
      OWNER_ID,
      [{ actorId: OWNER_ID, actorType: "owner" }],
    );

    const memberRows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, 4))
      .limit(1)
      .all();
    const member = getMember(memberRows);

    const msg = await createMessage(conversation.id, OWNER_ID, "owner", "Hello");
    const [exec] = await db
      .insert(executions)
      .values({
        id: `exec-${randomId()}`,
        conversationId: conversation.id,
        memberId: member.id,
        triggeringMessageId: msg.id,
        status: "completed",
        timeoutMs: 30000,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    if (!exec) throw new Error("execution insert failed");

    const response = await POST(
      new NextRequest(`http://localhost/api/council/executions/${exec.id}/retry`),
      { params: Promise.resolve({ id: exec.id }) },
    );

    expect(response.status).toBe(400);
  });

  it("returns 200 when an authorized participant retries a failed execution", async () => {
    const conversation = await createConversation(
      `conv-retry-authorized-${randomId()}`,
      "Authorized conversation",
      OWNER_ID,
      [{ actorId: OWNER_ID, actorType: "owner" }],
    );

    const memberRows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, 4))
      .limit(1)
      .all();
    const member = getMember(memberRows);

    const msg = await createMessage(conversation.id, OWNER_ID, "owner", "Hello");
    const exec = await createFailedExecution(conversation.id, member.id, msg.id);

    const response = await POST(
      new NextRequest(`http://localhost/api/council/executions/${exec.id}/retry`),
      { params: Promise.resolve({ id: exec.id }) },
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.execution.executionId).toBeDefined();
    expect(body.execution.status).toBe("queued");
  });
});
