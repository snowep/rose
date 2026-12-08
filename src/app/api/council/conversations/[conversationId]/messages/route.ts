import {
  orchestrationEngine,
  type ActorType,
  type ExecutionRecord,
} from "@/domains/council/orchestration";
import { NextRequest, NextResponse } from "next/server";

const VALID_SENDER_TYPES: ActorType[] = ["owner", "council_member", "system"];

interface MessageRequestBody {
  senderId?: unknown;
  senderType?: unknown;
  content?: unknown;
  targetMemberId?: unknown;
  awaitResponse?: unknown;
}

/**
 * POST a message into a conversation and optionally dispatch the responding
 * member execution. The response carries the persisted message and, when a
 * runtime dispatch was requested, its execution record with final status.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> },
) {
  const { conversationId } = await context.params;

  let body: MessageRequestBody;
  try {
    body = (await request.json()) as MessageRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const senderId = typeof body.senderId === "string" ? body.senderId : undefined;
  const senderType = VALID_SENDER_TYPES.includes(body.senderType as ActorType)
    ? (body.senderType as ActorType)
    : undefined;
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const targetMemberId = typeof body.targetMemberId === "string" ? body.targetMemberId : undefined;

  if (!senderId || !senderType) {
    return NextResponse.json(
      { error: "senderId and senderType (owner | council_member | system) are required" },
      { status: 400 },
    );
  }
  if (!content) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  try {
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    if (conversation.status !== "active") {
      return NextResponse.json({ error: "Conversation is not active" }, { status: 409 });
    }

    await orchestrationEngine.assertSenderIsParticipant(conversationId, senderId, senderType);

    if (senderType === "council_member") {
      const member = await orchestrationEngine.getMemberByAgentId(senderId);
      if (!member) {
        return NextResponse.json({ error: "Unknown council member sender" }, { status: 400 });
      }
    }

    const message = await orchestrationEngine.addMessage({
      conversationId,
      senderId,
      senderType,
      content,
      messageType: "text",
    });

    let execution: ExecutionRecord | undefined;
    if (senderType === "owner") {
      // Complete the message-response cycle: dispatch the target (or sole
      // member) participant's runtime execution in response to this message.
      const participants = await orchestrationEngine.getConversationParticipants(conversationId);
      const memberParticipant = participants.find((p) => p.actorType === "council_member");
      const resolvedMemberId = targetMemberId ?? memberParticipant?.actorId;
      if (resolvedMemberId) {
        const member = await orchestrationEngine.getMemberByAgentId(resolvedMemberId);
        if (!member) {
          return NextResponse.json(
            { error: "Target member is not an occupied council member" },
            { status: 400 },
          );
        }
        execution = await orchestrationEngine.dispatchResponse(conversationId, member.id);
        if (body.awaitResponse === true) {
          execution = await orchestrationEngine.awaitExecution(execution.executionId, {
            timeoutMs: 30000,
          });
        }
      }
    }

    return NextResponse.json({ message, execution }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message.includes("not a participant")
      ? 403
      : message.includes("did not complete in time")
        ? 504
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * GET message history for a conversation, newest last.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> },
) {
  const { conversationId } = await context.params;
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");

  const conversation = await orchestrationEngine.getConversationById(conversationId);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined;
  const messages = await orchestrationEngine.getConversationMessages(
    conversationId,
    Number.isFinite(limit) ? limit : undefined,
  );
  return NextResponse.json({ conversationId, messages });
}
