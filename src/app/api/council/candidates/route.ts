import { governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { requireFounder, requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createCandidateSchema = z.object({
  agentId: z.string().min(1, "agentId is required"),
  proposedSeat: z.number().int().min(5).max(11),
  proposedRole: z.literal("at-large"),
  sessionId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  await requirePrincipal(request);
  try {
    const candidates = await governanceService.listCandidates();
    return NextResponse.json({ candidates });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const parsed = createCandidateSchema.parse(body);

    // Resolve the acting founder from trusted server-side identity.
    // Never auto-select the first permanent founder — that gives seat 1 a
    // special role, contradicting the equal-founder governance model.
    // Never trust client-supplied nominatorId.
    const founder = requireFounder();
    if (!founder) {
      return NextResponse.json(
        { error: "No acting founder configured (FOUNDER_AGENT_ID not set)" },
        { status: 403 },
      );
    }

    const { candidate, auditId } = await governanceService.createCandidate({
      agentId: parsed.agentId,
      proposedSeat: parsed.proposedSeat as CouncilSeatNumber,
      proposedRole: parsed.proposedRole,
      nominatorId: founder.id,
      sessionId: parsed.sessionId,
    });
    return NextResponse.json({ candidate, auditId }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 },
      );
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = /already exists/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
