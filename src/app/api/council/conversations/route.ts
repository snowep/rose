import { councilCommunicationService } from "@/domains/council/communication-service";
import { NextRequest, NextResponse } from "next/server";

const OWNER_ID = "owner-principal";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const conversationId = searchParams.get("conversationId");

  if (conversationId) {
    const conversation = await councilCommunicationService.getConversation(conversationId);
    const messages = await councilCommunicationService.getConversationMessages(conversationId);
    return NextResponse.json({ conversation, messages });
  }

  if (type === "direct") {
    const occupiedMembers = await councilCommunicationService.getOccupiedMembers();
    const directConversations = await councilCommunicationService.getConversationsByOwner(OWNER_ID);
    return NextResponse.json({
      members: occupiedMembers.length,
      occupiedMembers,
      conversations: directConversations,
    });
  }

  if (type === "council-wide") {
    const councilWideConversations =
      await councilCommunicationService.getConversationsByOwner(OWNER_ID);
    return NextResponse.json({ councilWideConversations });
  }

  return NextResponse.json({ error: "Invalid type parameter" }, { status: 400 });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { type, memberId, title, initialMessage } = body;

  try {
    if (type === "direct") {
      const conversation = await councilCommunicationService.createDirectConversation({
        ownerId: OWNER_ID,
        memberId,
        title,
      });
      return NextResponse.json({ conversation }, { status: 201 });
    }

    if (type === "council-wide") {
      const conversation = await councilCommunicationService.createCouncilWideConversation({
        ownerId: OWNER_ID,
        title,
        initialMessage,
      });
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
