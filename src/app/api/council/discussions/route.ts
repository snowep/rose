import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversationId");

  if (conversationId) {
    const state = orchestrationEngine.getDiscussionState(conversationId);
    const messages = await orchestrationEngine.getConversationMessages(conversationId);
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    return NextResponse.json({ state, messages, conversation });
  }

  // Get all active discussions via sessions
  const sessions = await orchestrationEngine.getOccupiedMembers();
  return NextResponse.json({ activeDiscussions: sessions.length });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { title, initialMessage, type, memberSeat } = body;

  try {
    if (type === "council-wide") {
      const conversation = await orchestrationEngine.createCouncilWideConversation(
        "owner-principal",
        title || "Council Discussion",
        initialMessage,
      );

      return NextResponse.json({ conversation }, { status: 201 });
    }

    if (type === "direct" && memberSeat) {
      const conversation = await orchestrationEngine.createDirectConversation(
        "owner-principal",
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

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
