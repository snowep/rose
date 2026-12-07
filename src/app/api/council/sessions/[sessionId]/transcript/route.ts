import { db } from "@/db";
import { messages } from "@/db/schema";
import { councilService } from "@/domains/council/service";
import { eq } from "drizzle-orm";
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
      return NextResponse.json({
        sessionId: session.id,
        conversationId: null,
        transcript: [],
      });
    }
    const sessionMessages = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, session.conversationId))
      .orderBy((m) => m.createdAt);
    return NextResponse.json({
      sessionId: session.id,
      conversationId: session.conversationId,
      transcript: sessionMessages.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        senderType: m.senderType,
        content: m.content,
        messageType: m.messageType,
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
