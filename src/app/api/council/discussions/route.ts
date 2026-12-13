import { db } from "@/db";
import { discussions } from "@/db/schema";
import { orchestrationEngine } from "@/domains/council/orchestration";
import { requirePrincipal, type Principal } from "@/lib/auth";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  await requirePrincipal(request);
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  if (conversationId) {
    const state = await orchestrationEngine.getDiscussionState(conversationId);
    const messages = await orchestrationEngine.getConversationMessages(conversationId);
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    return NextResponse.json({ state, messages, conversation });
  }

  // All discussions, newest first, with execution counts.
  // Note: resumeInterruptedDiscussions() should be called at app startup,
  // not on every GET request. State mutation on read is prohibited.
  const all = await db.select().from(discussions).orderBy(desc(discussions.createdAt));
  return NextResponse.json({
    discussions: all.map((row) => ({
      conversationId: row.conversationId,
      status: row.status,
      currentTurn: row.currentTurn,
      maxTurns: row.maxTurns,
      currentSpeakerIndex: row.currentSpeakerIndex,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      failureReason: row.failureReason,
    })),
  });
}

export async function POST(request: NextRequest) {
  let _principal: Principal;
  try {
    _principal = await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  const body = await request.json();
  const { title, initialMessage, type, memberSeat } = body;

  try {
    if (type === "council-wide") {
      const conversation = await orchestrationEngine.createCouncilWideConversation(
        _principal.id,
        title || "Council Discussion",
        initialMessage,
      );

      return NextResponse.json({ conversation }, { status: 201 });
    }

    if (type === "direct" && memberSeat) {
      const conversation = await orchestrationEngine.createDirectConversation(
        _principal.id,
        memberSeat,
        initialMessage,
      );

      return NextResponse.json({ conversation }, { status: 201 });
    }

    return NextResponse.json(
      { error: "Invalid discussion type or missing parameters" },
      { status: 400 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  const body = await request.json();
  const { conversationId, action } = body;

  try {
    if (action === "start") {
      await orchestrationEngine.startDiscussion(conversationId);
      return NextResponse.json({ status: "started" });
    }

    if (action === "cancel") {
      await orchestrationEngine.cancelDiscussion(conversationId);
      return NextResponse.json({ status: "cancelled" });
    }

    if (action === "restart") {
      await orchestrationEngine.restartDiscussion(conversationId);
      return NextResponse.json({ status: "restarted" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
