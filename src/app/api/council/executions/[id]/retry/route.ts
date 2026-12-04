import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const executionId = request.nextUrl.pathname.split("/")[5];

  if (!executionId) {
    return NextResponse.json({ error: "Execution ID required" }, { status: 400 });
  }

  try {
    const execution = await orchestrationEngine.getExecutionById(executionId);

    if (!execution) {
      return NextResponse.json({ error: "Execution not found" }, { status: 404 });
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

    const member = await orchestrationEngine.getMemberByAgentId(execution.memberId);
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
