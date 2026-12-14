import { orchestrationEngine, OWNER_ACTOR_ID } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    await requirePrincipal(request);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes("origin") ||
        error.message.includes("host") ||
        error.message.includes("Origin") ||
        error.message.includes("Host"))
    ) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const conversationId = searchParams.get("conversationId");

  if (conversationId) {
    const conversation = await orchestrationEngine.getConversationById(conversationId);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }
    const messages = await orchestrationEngine.getConversationMessages(conversationId);
    const participants = await orchestrationEngine.getConversationParticipants(conversationId);
    const executions = await orchestrationEngine.getExecutionHistory(conversationId);
    return NextResponse.json({ conversation, messages, participants, executions });
  }

  if (type === "direct") {
    const occupiedMembers = await orchestrationEngine.getOccupiedMembers();
    const conversations = await orchestrationEngine.getConversationsByOwner(OWNER_ACTOR_ID);
    return NextResponse.json({
      members: occupiedMembers.length,
      occupiedMembers,
      conversations,
    });
  }

  if (type === "council-wide") {
    const conversations = await orchestrationEngine.getConversationsByOwner(OWNER_ACTOR_ID);
    const councilWide = conversations.filter((c) => c.type === "council-wide");
    return NextResponse.json({ conversations: councilWide });
  }

  const conversations = await orchestrationEngine.getConversationsByOwner(OWNER_ACTOR_ID);
  return NextResponse.json({ conversations });
}

export async function POST(request: NextRequest) {
  await requirePrincipal(request);
  const body = await request.json();
  const { type, memberSeat, memberId, title, initialMessage } = body;

  try {
    if (type === "direct") {
      // Support both memberSeat (legacy) and memberId (new preferred)
      if (typeof memberId !== "string") {
        if (typeof memberSeat !== "number") {
          return NextResponse.json({ error: "memberId (string) is required" }, { status: 400 });
        }
        const conversation = await orchestrationEngine.getOrCreateDirectConversation(
          OWNER_ACTOR_ID,
          memberSeat,
          initialMessage,
          title,
        );
        return NextResponse.json({ conversation }, { status: 201 });
      }

      // Validate memberId exists
      const member = await orchestrationEngine.getMemberByAgentId(memberId);
      if (!member) {
        return NextResponse.json(
          { error: `No member found for agentId "${memberId}"` },
          { status: 404 },
        );
      }

      const conversation = await orchestrationEngine.getOrCreateDirectConversationByAgentId(
        OWNER_ACTOR_ID,
        memberId,
        title,
        initialMessage,
      );
      return NextResponse.json({ conversation }, { status: 201 });
    }

    if (type === "council-wide") {
      const conversation = await orchestrationEngine.createCouncilWideConversation(
        OWNER_ACTOR_ID,
        title || "Council Discussion",
        initialMessage,
      );
      return NextResponse.json({ conversation }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid conversation type" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
