import { councilService } from "@/domains/council/service";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const session = await councilService.getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    if (!session.conversationId) {
      return NextResponse.json({ transcript: [] });
    }
    // Transcript is derived from the linked conversation
    return NextResponse.json({
      sessionId: session.id,
      conversationId: session.conversationId,
      transcript: [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
