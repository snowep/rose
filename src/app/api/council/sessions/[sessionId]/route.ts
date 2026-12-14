import { councilService } from "@/domains/council/service";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const sessionActionSchema = z.object({
  action: z.enum(["start", "complete", "cancel"]),
  quorumAchieved: z.boolean().optional(),
});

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
    return NextResponse.json({ session });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  try {
    const { sessionId } = await params;
    const body = await request.json();
    const parsed = sessionActionSchema.parse(body);

    if (parsed.action === "start") {
      const session = await councilService.startSession(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      return NextResponse.json({ session });
    }

    if (parsed.action === "complete") {
      const session = await councilService.completeSession(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      return NextResponse.json({ session });
    }

    if (parsed.action === "cancel") {
      const session = await councilService.cancelSession(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      return NextResponse.json({ session });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 },
      );
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = /not in scheduled|not in active|already closed/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
