import { getGovernanceRules, governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { requireFounder, requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  await requirePrincipal(request);
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  try {
    if (action === "seats") {
      const vacantSeats = await governanceService.getVacantSeats();
      return NextResponse.json({ vacantSeats });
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

    if (action === "proposals") {
      const proposals = await governanceService.listProposals();
      return NextResponse.json({ proposals });
    }

    if (action === "proposal") {
      const proposalId = searchParams.get("id");
      if (!proposalId) {
        return NextResponse.json({ error: "id is required" }, { status: 400 });
      }
      const record = await governanceService.getProposal(proposalId);
      if (!record) {
        return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
      }
      return NextResponse.json(record);
    }

    if (action === "can-replace") {
      const seat = searchParams.get("seat");
      if (!seat) {
        return NextResponse.json({ error: "seat is required" }, { status: 400 });
      }
      const result = await governanceService.canReplaceMember(Number(seat) as CouncilSeatNumber);
      return NextResponse.json(result);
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
  await requirePrincipal(request);
  const founder = requireFounder();
  if (!founder) {
    return NextResponse.json(
      { error: "No acting founder configured (FOUNDER_AGENT_ID not set)" },
      { status: 403 },
    );
  }
  const body = await request.json();
  const { action, seat, evaluation, memberId, scope, title, description } = body;

  try {
    if (action === "can-replace") {
      const result = await governanceService.canReplaceMember(seat as CouncilSeatNumber);
      return NextResponse.json(result);
    }

    if (action === "evaluate-member") {
      if (!memberId || !evaluation) {
        return NextResponse.json(
          { error: "memberId and evaluation are required" },
          { status: 400 },
        );
      }
      const record = await governanceService.recordReplacementEvaluation(
        memberId,
        evaluation,
        founder.id,
      );
      return NextResponse.json({ record }, { status: 201 });
    }

    if (action === "create-proposal") {
      if (!scope || !title) {
        return NextResponse.json({ error: "scope and title are required" }, { status: 400 });
      }
      const targetSeat = seat ? Number(seat) : undefined;
      const proposal = await governanceService.createProposal({
        scope,
        title,
        description: description ?? "",
        proposerId: founder.id,
        targetSeat: targetSeat as CouncilSeatNumber | undefined,
      });
      return NextResponse.json({ proposal }, { status: 201 });
    }

    if (action === "create-candidate-proposal") {
      const { candidateId, title, description } = body;
      if (!candidateId || !title) {
        return NextResponse.json({ error: "candidateId and title are required" }, { status: 400 });
      }
      const result = await governanceService.createCandidateProposal({
        candidateId,
        proposerId: founder.id,
        title,
        description,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (action === "vote") {
      const { proposalId, voterType, vote, rationale } = body;
      if (!proposalId || !voterType || !vote) {
        return NextResponse.json(
          { error: "proposalId, voterType, and vote are required" },
          { status: 400 },
        );
      }
      const result = await governanceService.castVote({
        proposalId,
        voterType,
        voterId: founder.id,
        vote,
        rationale,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (action === "accept-candidate") {
      const { seat, candidateAgentId, proposalId } = body;
      if (!seat || !candidateAgentId || !proposalId) {
        return NextResponse.json(
          { error: "seat, candidateAgentId, and proposalId are required" },
          { status: 400 },
        );
      }
      const result = await governanceService.acceptCandidate(
        seat as CouncilSeatNumber,
        candidateAgentId,
        proposalId,
      );
      return NextResponse.json(result);
    }

    if (action === "appoint") {
      const { candidateId, seat, proposalId } = body;
      if (!candidateId || !seat || !proposalId) {
        return NextResponse.json(
          { error: "candidateId, seat, and proposalId are required" },
          { status: 400 },
        );
      }
      const result = await governanceService.appointCandidate(
        candidateId,
        seat as CouncilSeatNumber,
        founder.id,
        proposalId,
      );
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = /already voted|not found|not an occupied|requires|cannot/i.test(message)
      ? 409
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
