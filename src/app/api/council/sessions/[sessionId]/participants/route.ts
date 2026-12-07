import { councilService } from "@/domains/council/service";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const participants = await councilService.getSessionParticipants(sessionId);
    return NextResponse.json({ participants });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const body = await request.json();
    const { actorId, actorType } = body;
    if (!actorId || !actorType) {
      return NextResponse.json(
        { error: "actorId and actorType are required" },
        { status: 400 },
      );
    }
    const participant = await councilService.addSessionParticipant(
      sessionId,
      actorId,
      actorType,
    );
    return NextResponse.json({ participant }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params;
    const body = await request.json();
    const { actorId, actorType } = body;
    if (!actorId || !actorType) {
      return NextResponse.json(
        { error: "actorId and actorType are required" },
        { status: 400 },
      );
    }
    await councilService.removeSessionParticipant(sessionId, actorId, actorType);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
