import { getOccupiedMembers } from "@/domains/council/governance-queries";
import { governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createCandidateSchema = z
  .object({
    agentId: z.string(),
    proposedSeat: z.number().min(1).max(11),
    proposedRole: z.enum(["permanent-founder", "at-large"]),
    sessionId: z.string().optional(),
  })
  .refine(
    (data) => {
      // GOV-01: Permanent founder seats (1-4) cannot accept new candidates
      if (data.proposedSeat >= 1 && data.proposedSeat <= 4) {
        return false;
      }
      if (data.proposedSeat >= 1 && data.proposedSeat <= 4) {
        return data.proposedRole === "permanent-founder";
      }
      return data.proposedRole === "at-large";
    },
    {
      message: "Seats 1-4 are permanent founder seats and cannot accept new candidates",
      path: ["proposedSeat"],
    },
  );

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
  await requirePrincipal(request);
  try {
    const body = await request.json();
    const parsed = createCandidateSchema.parse(body);

    // Derive the nominatorId server-side: use the first permanent founder
    // member's agent ID. Never trust client-provided nominatorId.
    const founders = await getOccupiedMembers();
    const founder = founders.find((m) => m.role === "permanent-founder");
    if (!founder) {
      return NextResponse.json(
        { error: "No permanent founder available to nominate" },
        { status: 400 },
      );
    }

    const { candidate, auditId } = await governanceService.createCandidate({
      agentId: parsed.agentId,
      proposedSeat: parsed.proposedSeat as CouncilSeatNumber,
      proposedRole: parsed.proposedRole,
      nominatorId: founder.agentId,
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
