import { councilService } from "@/domains/council/service";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createSessionSchema = z.object({
  agenda: z.array(
    z.object({
      id: z.string(),
      sessionId: z.string(),
      title: z.string(),
      description: z.string(),
      status: z.enum(["pending", "discussing", "voting", "decided", "tabled"]),
      order: z.number(),
      createdAt: z.string().datetime(),
    }),
  ),
  sessionType: z.enum(["initial-founder-seating", "ordinary"]).default("ordinary"),
  // Client-generated session id, mirrored on each agenda item. Keeps the session
  // and its agenda items linked under a single identifier.
  sessionId: z.string().optional(),
});

export async function GET() {
  try {
    const sessions = await councilService.getSessions();
    return NextResponse.json({ sessions });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const principal = await requirePrincipal(request);
    const body = await request.json();
    const parsed = createSessionSchema.parse(body);

    const session = await councilService.conveneSession(
      parsed.agenda.map((item) => ({
        ...item,
        proposerId: principal.id,
        createdAt: new Date(item.createdAt),
      })),
      parsed.sessionType,
      parsed.sessionId,
    );
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 },
      );
    }
    // Origin/host validation failures are client errors (403), not server errors (500).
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
}
