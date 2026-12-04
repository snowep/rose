import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  if (conversationId) {
    const executions = await orchestrationEngine.getExecutionHistory(conversationId);
    return NextResponse.json({ executions });
  }

  // Get all executions (last 100, newest first)
  const executions = await orchestrationEngine.getAllExecutions(100);
  return NextResponse.json({ executions });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { conversationId, memberId, triggeringMessageId, inputContext, timeoutMs } = body;

  try {
    const execution = await orchestrationEngine.startExecutionFromMessage({
      conversationId,
      memberId,
      triggeringMessageId,
      inputContext,
      timeoutMs,
    });

    return NextResponse.json({ execution }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { executionId, status } = body;

  try {
    if (status === "cancelled") {
      await orchestrationEngine.cancelExecution(executionId);
      return NextResponse.json({ status: "cancelled" });
    }

    return NextResponse.json({ error: "Invalid status transition" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
