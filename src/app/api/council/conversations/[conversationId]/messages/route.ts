import { orchestrationEngine, type ExecutionRecord } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

interface MessageRequestBody {
  content: string;
  targetMemberId?: string;
  awaitResponse?: boolean;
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
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  const { conversationId } = await context.params;

  let body: MessageRequestBody;
  try {
    body = (await request.json()) as MessageRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  const targetMemberId = typeof body.targetMemberId === "string" ? body.targetMemberId : undefined;
  const awaitResponse = body.awaitResponse === true;

  if (!content) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  // Derive the principal server-side. The browser can no longer assert its
  // own senderId/senderType.
  const _sender = await requirePrincipal(request);

  try {
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    if (conversation.status !== "active") {
      return NextResponse.json({ error: "Conversation is not active" }, { status: 409 });
    }

    await orchestrationEngine.assertSenderIsParticipant(conversationId, _sender.id, _sender.type);

    // Validate the target member against conversation participants.
    const participants = await orchestrationEngine.getConversationParticipants(conversationId);
    const targetIsParticipant = participants.some(
      (participant) =>
        participant.actorType === "council_member" && participant.actorId === targetMemberId,
    );
    if (targetMemberId !== undefined && !targetIsParticipant) {
      return NextResponse.json(
        { error: "Target is not a conversation participant" },
        { status: 400 },
      );
    }

    const message = await orchestrationEngine.addMessage({
      conversationId,
      senderId: _sender.id,
      senderType: _sender.type,
      content,
      messageType: "text",
    });

    let execution: ExecutionRecord | undefined;
    if (_sender.type === "owner") {
      // Complete the message-response cycle: dispatch the target (or sole
      // member) participant's runtime execution in response to this message.
      const resolvedMemberId =
        targetMemberId ?? participants.find((p) => p.actorType === "council_member")?.actorId;
      if (resolvedMemberId) {
        const member = await orchestrationEngine.getMemberByAgentId(resolvedMemberId);
        if (!member) {
          return NextResponse.json(
            { error: "Target member is not an occupied council member" },
            { status: 400 },
          );
        }
        // FIX: Pass the exact message ID just inserted instead of relying on
        // dispatchResponse() which retrieves the last message (race condition under concurrency).
        execution = await orchestrationEngine.startExecutionFromMessage({
          conversationId,
          memberId: member.id,
          triggeringMessageId: message.id,
        });
        if (awaitResponse) {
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
  const principal = await requirePrincipal(request);
  const { conversationId } = await context.params;
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit");

  const conversation = await orchestrationEngine.getConversationById(conversationId);
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  try {
    await orchestrationEngine.assertSenderIsParticipant(
      conversationId,
      principal.id,
      principal.type,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 403 });
  }

  const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined;
  const messages = await orchestrationEngine.getConversationMessages(
    conversationId,
    Number.isFinite(limit) ? limit : undefined,
  );
  return NextResponse.json({ conversationId, messages });
}
