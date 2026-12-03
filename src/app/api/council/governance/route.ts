import { getGovernanceRules, governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  try {
    if (action === "seats") {
      const vacantSeats = governanceService.getVacantSeats();
      return NextResponse.json({ vacantSeats });
    }

    if (action === "quorum") {
      return NextResponse.json({
        quorumMet: (yesVotes: string[], noVotes: string[]) =>
          governanceService.hasQuorum(yesVotes, noVotes),
      });
    }

    if (action === "required-approvals") {
      const scope = searchParams.get("scope") || "rule-change";
      const approvals = await governanceService.calculateRequiredApprovals(
        scope as
          | "member-removal"
          | "rule-change"
          | "budget-reallocation"
          | "external-integration"
          | "data-export",
      );
      return NextResponse.json({ approvals });
    }

    // Default: return governance status
    return NextResponse.json({
      service: "active",
      rules: getGovernanceRules(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { action, seat, evaluation } = body;

  try {
    if (action === "can-replace") {
      const result = await governanceService.canReplaceMember(seat as CouncilSeatNumber);
      return NextResponse.json(result);
    }

    if (action === "evaluate-member") {
      const record = await governanceService.recordReplacementEvaluation(
        seat, // Would need proper memberId
        evaluation,
        "owner-principal",
      );
      return NextResponse.json({ record });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
}
