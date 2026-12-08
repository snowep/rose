import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  // Require conversation-scoped access: listing all executions across
  // conversations is not permitted (exposes raw stderr and internal IDs).
  if (!conversationId) {
    return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
  }

  const executions = await orchestrationEngine.getExecutionHistory(conversationId);
  return NextResponse.json({ executions });
}

export async function POST(request: NextRequest) {
  let body: {
    conversationId?: unknown;
    memberId?: unknown;
    triggeringMessageId?: unknown;
    inputContext?: unknown;
    timeoutMs?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { conversationId, memberId, triggeringMessageId, inputContext, timeoutMs } = body;

  try {
    const execution = await orchestrationEngine.startExecutionFromMessage({
      conversationId: conversationId as string,
      memberId: memberId as string,
      triggeringMessageId: triggeringMessageId as string,
      inputContext: inputContext as Record<string, unknown> | undefined,
      timeoutMs: typeof timeoutMs === "number" ? timeoutMs : undefined,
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
  let body: { executionId?: unknown; status?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const { executionId, status } = body;

  try {
    if (status === "cancelled") {
      await orchestrationEngine.cancelExecution(executionId as string);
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
