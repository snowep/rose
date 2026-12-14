import { getMemberById } from "@/domains/council/governance-queries";
import { orchestrationEngine } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id: executionId } = await context.params;

  if (!executionId) {
    return NextResponse.json({ error: "Execution ID required" }, { status: 400 });
  }

  let principal;
  try {
    principal = await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }

  try {
    const execution = await orchestrationEngine.getExecutionById(executionId);

    if (!execution) {
      return NextResponse.json({ error: "Execution not found" }, { status: 404 });
    }

    // Verify the conversation exists and the principal is a participant.
    const conversation = await orchestrationEngine.getConversationById(execution.conversationId);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    try {
      await orchestrationEngine.assertSenderIsParticipant(
        execution.conversationId,
        principal.id,
        principal.type,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      return NextResponse.json({ error: message }, { status: 403 });
    }

    if (execution.status !== "failed") {
      return NextResponse.json(
        { error: `Cannot retry execution with status ${execution.status}` },
        { status: 400 },
      );
    }

    const messages = await orchestrationEngine.getConversationMessages(execution.conversationId);
    const triggeringMessage = messages.find((m) => m.id === execution.triggeringMessageId);

    if (!triggeringMessage) {
      return NextResponse.json({ error: "Triggering message not found" }, { status: 404 });
    }

    const member = await getMemberById(execution.memberId);
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const newExecution = await orchestrationEngine.startExecutionFromMessage({
      conversationId: execution.conversationId,
      memberId: member.id,
      triggeringMessageId: triggeringMessage.id,
      timeoutMs: execution.timeoutMs,
    });

    return NextResponse.json({ execution: newExecution });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
