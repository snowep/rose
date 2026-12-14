import { governanceService } from "@/domains/council/governance-service";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const evaluateCandidateSchema = z.object({
  status: z.enum(["under_evaluation", "approved", "rejected", "withdrawn"]),
  notes: z.string().optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> },
) {
  try {
    const { candidateId } = await params;
    const candidate = await governanceService.getCandidate(candidateId);
    if (!candidate) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }
    return NextResponse.json({ candidate });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> },
) {
  let principal;
  try {
    principal = await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
  try {
    const { candidateId } = await params;
    const body = await request.json();
    const parsed = evaluateCandidateSchema.parse(body);

    const candidate = await governanceService.evaluateCandidate(
      candidateId,
      { status: parsed.status, notes: parsed.notes },
      principal.id,
    );
    return NextResponse.json({ candidate });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 },
      );
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = /not found/i.test(message) ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
