import { db } from "@/db";
import {
  councilMembers,
  discussions,
  executions,
  governanceProposals,
  governanceVotes,
  memberEvaluations,
  type NewGovernanceProposal,
  type NewGovernanceVote,
  type NewMemberEvaluation,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  COUNCIL_APPROVALS_REQUIRED,
  COUNCIL_QUORUM,
  COUNCIL_SEATS,
  FIVE_MEETING_WINDOW,
  FOUNDER_APPROVALS_REQUIRED,
  isPermanentFounderSeat,
} from "./constants";
import { getIdentityByAgentId } from "./identities";
import type { CouncilSeatNumber } from "./types";

export interface GovernanceRule {
  id: string;
  name: string;
  description: string;
  threshold: number;
  voterType: "council" | "permanent-founder" | "principal";
  scope:
    | "member-removal"
    | "rule-change"
    | "budget-reallocation"
    | "external-integration"
    | "data-export";
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_RULES: GovernanceRule[] = [
  {
    id: "rule-principal-approval",
    name: "Principal Approval Required",
    description: "Actions requiring Principal approval",
    threshold: 1,
    voterType: "principal",
    scope: "member-removal",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "rule-council-majority",
    name: "Council Majority Vote",
    description: "Standard council decisions requiring 6/11 votes",
    threshold: 6,
    voterType: "council",
    scope: "rule-change",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export interface EvaluationRecord {
  id: string;
  memberId: string;
  seatNumber: CouncilSeatNumber;
  lowestVoteCount: number;
  meetingIds: string[];
  meetingsExcluded: number;
  recommendation: "retain" | "replace";
  evaluatedAt: Date;
  evaluatedBy: string;
}

export interface ProposalInput {
  scope:
    | "member-removal"
    | "rule-change"
    | "budget-reallocation"
    | "external-integration"
    | "data-export";
  title: string;
  description: string;
  proposerId: string;
  targetSeat?: CouncilSeatNumber;
  targetMemberId?: string;
}

export interface VoteInput {
  proposalId: string;
  voterType: "owner" | "council_member" | "system";
  voterId: string;
  vote: "yes" | "no" | "abstain";
  rationale?: string;
}

export class GovernanceService {
  private readonly defaultRulesInternal: GovernanceRule[] = DEFAULT_RULES;

  getDefaultRules(): GovernanceRule[] {
    return this.defaultRulesInternal;
  }

  async canReplaceMember(seat: CouncilSeatNumber): Promise<{
    canReplace: boolean;
    reason: string;
  }> {
    if (isPermanentFounderSeat(seat)) {
      return {
        canReplace: false,
        reason: "Permanent founder seat (seats 1-4) cannot be replaced by Council vote",
      };
    }

    const member = await this.getMemberBySeat(seat);

    if (!member) {
      return { canReplace: true, reason: "Seat is vacant" };
    }

    if (member.termEnd && new Date() >= member.termEnd) {
      return { canReplace: true, reason: "Term has ended" };
    }

    const { eligible, lowestVoteCount, meetingsIncluded } = await this.checkFiveMeetingRule(
      member.id,
    );

    return {
      canReplace: eligible,
      reason: eligible
        ? `Member's lowest vote count across ${meetingsIncluded} meetings is ${lowestVoteCount}; eligible for replacement`
        : `Member has not completed ${FIVE_MEETING_WINDOW} meetings or lowest vote count not yet determined`,
    };
  }

  async checkFiveMeetingRule(memberId: string): Promise<{
    eligible: boolean;
    lowestVoteCount: number;
    meetingsIncluded: number;
    meetingIds: string[];
    meetingsExcluded: number;
  }> {
    // Get completed council-wide discussions
    const completedDiscussions = await db
      .select({ conversationId: discussions.conversationId })
      .from(discussions)
      .where(eq(discussions.status, "completed"))
      .orderBy(desc(discussions.completedAt))
      .limit(FIVE_MEETING_WINDOW);

    if (completedDiscussions.length === 0) {
      return {
        eligible: false,
        lowestVoteCount: 0,
        meetingsIncluded: 0,
        meetingIds: [],
        meetingsExcluded: 0,
      };
    }

    const meetingIds = completedDiscussions.map((d) => d.conversationId);

    // For each meeting, count votes cast by this member (yes + no + abstain)
    const voteCounts: number[] = [];
    let meetingsExcluded = 0;

    for (const meetingId of meetingIds) {
      const memberVotes = await db
        .select({ vote: executions.id })
        .from(executions)
        .where(
          and(
            eq(executions.conversationId, meetingId),
            eq(executions.memberId, memberId),
            eq(executions.status, "completed"),
          ),
        );

      if (memberVotes.length > 0) {
        voteCounts.push(memberVotes.length);
      } else {
        meetingsExcluded++;
      }
    }

    if (voteCounts.length < FIVE_MEETING_WINDOW) {
      return {
        eligible: false,
        lowestVoteCount: voteCounts.length > 0 ? Math.min(...voteCounts) : 0,
        meetingsIncluded: voteCounts.length,
        meetingIds,
        meetingsExcluded,
      };
    }

    const lowestVoteCount = Math.min(...voteCounts);
    const eligible = lowestVoteCount > 0;

    return {
      eligible,
      lowestVoteCount,
      meetingsIncluded: voteCounts.length,
      meetingIds,
      meetingsExcluded,
    };
  }

  async calculateRequiredApprovals(
    scope:
      | "member-removal"
      | "rule-change"
      | "budget-reallocation"
      | "external-integration"
      | "data-export",
  ): Promise<{
    required: number;
    approvers: string[];
    type: "council" | "permanent-founder" | "principal";
  }> {
    if (scope === "member-removal") {
      const members = await this.getOccupiedMembers();
      return {
        required: COUNCIL_APPROVALS_REQUIRED,
        approvers: members.map((m) => m.agentId),
        type: "council",
      };
    }

    if (
      scope === "rule-change" ||
      scope === "budget-reallocation" ||
      scope === "external-integration" ||
      scope === "data-export"
    ) {
      return {
        required: 1,
        approvers: ["owner-principal"],
        type: "principal",
      };
    }

    return {
      required: COUNCIL_APPROVALS_REQUIRED,
      approvers: ["all-council"],
      type: "council",
    };
  }

  hasQuorum(yesVotes: string[], noVotes: string[]): boolean {
    const participating = yesVotes.length + noVotes.length;
    return participating >= COUNCIL_QUORUM;
  }

  async createProposal(input: ProposalInput): Promise<NewGovernanceProposal> {
    const requirements = await this.calculateRequiredApprovals(input.scope);

    if (input.scope === "rule-change") {
      const authorized =
        input.proposerId === "owner-principal" || (await this.isPermanentFounder(input.proposerId));
      if (!authorized) {
        throw new Error(
          "Rule changes require authorization by a permanent founder or the Principal",
        );
      }
    }

    const now = new Date();
    const proposal: NewGovernanceProposal = {
      id: randomUUID(),
      scope: input.scope,
      title: input.title,
      description: input.description,
      targetSeat: input.targetSeat ?? null,
      targetMemberId: input.targetMemberId ?? null,
      proposerId: input.proposerId,
      requiredApprovals: requirements.required,
      voterType: requirements.type,
      status: "pending",
      createdAt: now,
      decidedAt: null,
    };

    await db.insert(governanceProposals).values(proposal);
    return proposal;
  }

  async castVote(input: VoteInput): Promise<{ recorded: boolean; proposalStatus: string }> {
    const proposals = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, input.proposalId))
      .limit(1);
    const proposal = proposals[0];
    if (!proposal) {
      throw new Error(`Proposal ${input.proposalId} not found`);
    }
    if (proposal.status !== "pending") {
      throw new Error(`Proposal ${input.proposalId} is already ${proposal.status}`);
    }

    if (input.voterType === "council_member") {
      const member = await this.getMemberByAgentId(input.voterId);
      if (!member) {
        throw new Error(`Voter "${input.voterId}" is not an occupied council member`);
      }
    }

    if (proposal.scope === "member-removal") {
      const targetSeat = proposal.targetSeat;
      if (targetSeat && isPermanentFounderSeat(targetSeat)) {
        throw new Error(`Permanent founder seat ${targetSeat} cannot be removed by Council vote`);
      }
    }

    let vote: NewGovernanceVote;
    try {
      vote = {
        id: randomUUID(),
        proposalId: input.proposalId,
        voterType: input.voterType,
        voterId: input.voterId,
        vote: input.vote,
        rationale: input.rationale ?? null,
        createdAt: new Date(),
      };
      await db.insert(governanceVotes).values(vote);
    } catch (error) {
      if (error instanceof Error && /UNIQUE constraint/.test(error.message)) {
        throw new Error(`Voter ${input.voterId} has already voted on proposal ${input.proposalId}`);
      }
      throw error;
    }

    const status = await this.evaluateProposal(input.proposalId);
    return { recorded: true, proposalStatus: status };
  }

  async evaluateProposal(proposalId: string): Promise<string> {
    const proposals = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, proposalId))
      .limit(1);
    const proposal = proposals[0];
    if (!proposal) throw new Error(`Proposal ${proposalId} not found`);
    if (proposal.status !== "pending") return proposal.status;

    const votes = await db
      .select()
      .from(governanceVotes)
      .where(eq(governanceVotes.proposalId, proposalId));

    const yesVotes = votes.filter((v) => v.vote === "yes");

    let decided: "approved" | "rejected" | null = null;

    if (proposal.voterType === "principal") {
      const principalVote = votes.find(
        (v) => v.voterType === "owner" && v.voterId === "owner-principal",
      );
      if (principalVote) {
        decided = principalVote.vote === "yes" ? "approved" : "rejected";
      }
    } else if (proposal.voterType === "council") {
      const occupiedMembers = await this.getOccupiedMembers();
      if (yesVotes.length >= proposal.requiredApprovals) {
        decided = "approved";
      } else if (
        votes.length >= occupiedMembers.length &&
        yesVotes.length < proposal.requiredApprovals
      ) {
        decided = "rejected";
      }
    } else if (proposal.voterType === "permanent-founder") {
      if (yesVotes.length >= FOUNDER_APPROVALS_REQUIRED) {
        decided = "approved";
      } else {
        const founders = await this.getFounderMembers();
        const founderVotes = votes.filter((v) => founders.some((f) => f.agentId === v.voterId));
        const founderNos = founderVotes.filter((v) => v.vote === "no").length;
        if (
          founderVotes.length === founders.length &&
          founderNos > founders.length - FOUNDER_APPROVALS_REQUIRED
        ) {
          decided = "rejected";
        }
      }
    }

    if (decided) {
      await db
        .update(governanceProposals)
        .set({ status: decided, decidedAt: new Date() })
        .where(eq(governanceProposals.id, proposalId));
      return decided;
    }

    return "pending";
  }

  async getProposal(proposalId: string): Promise<{
    proposal: typeof governanceProposals.$inferSelect;
    votes: (typeof governanceVotes.$inferSelect)[];
  } | null> {
    const proposals = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, proposalId))
      .limit(1);
    const proposal = proposals[0];
    if (!proposal) return null;

    const votes = await db
      .select()
      .from(governanceVotes)
      .where(eq(governanceVotes.proposalId, proposalId))
      .orderBy(asc(governanceVotes.createdAt));

    return { proposal, votes };
  }

  async listProposals(): Promise<(typeof governanceProposals.$inferSelect)[]> {
    return db.select().from(governanceProposals).orderBy(desc(governanceProposals.createdAt));
  }

  async acceptCandidate(
    seat: CouncilSeatNumber,
    candidateAgentId: string,
  ): Promise<{ accepted: boolean; reason: string }> {
    if (isPermanentFounderSeat(seat)) {
      return { accepted: false, reason: "Permanent founder seats cannot accept new candidates" };
    }

    const identity = getIdentityByAgentId(candidateAgentId);
    if (!identity) {
      return { accepted: false, reason: `Candidate "${candidateAgentId}" has no Council identity` };
    }
    if (identity.seat !== seat) {
      return {
        accepted: false,
        reason: `Candidate identity maps to seat ${identity.seat}, not ${seat}`,
      };
    }

    const member = await this.getMemberBySeat(seat);
    if (member) {
      return {
        accepted: false,
        reason: `Seat ${seat} is currently occupied, cannot accept candidate`,
      };
    }

    const { governanceProposals, governanceVotes } = await import("@/db/schema");
    const proposal = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.scope, "member-removal"))
      .orderBy(desc(governanceProposals.createdAt))
      .limit(1);

    if (!proposal[0]) {
      return {
        accepted: false,
        reason: "No member-removal proposal found for candidate acceptance",
      };
    }

    const founders = await this.getFounderMembers();
    const founderVotes = await db
      .select()
      .from(governanceVotes)
      .where(eq(governanceVotes.proposalId, proposal[0].id));

    const validApprovals = new Set<string>();
    for (const vote of founderVotes) {
      if (vote.vote !== "yes") continue;
      const founder = founders.find((f) => f.agentId === vote.voterId);
      if (founder) {
        validApprovals.add(vote.voterId);
      }
    }

    if (validApprovals.size < FOUNDER_APPROVALS_REQUIRED) {
      return {
        accepted: false,
        reason: `Candidate acceptance requires ${FOUNDER_APPROVALS_REQUIRED} of 4 permanent founder approvals (got ${validApprovals.size} persisted)`,
      };
    }

    return {
      accepted: true,
      reason: `${identity.name} approved for seat ${seat} with ${validApprovals.size} founder approvals`,
    };
  }

  async recordReplacementEvaluation(
    memberId: string,
    evaluation: {
      lowestVoteCount: number;
      meetingIds: string[];
      meetingsExcluded: number;
    },
    evaluatedBy: string,
  ): Promise<EvaluationRecord> {
    const member = await this.getMemberById(memberId);
    if (!member) {
      throw new Error(`Member ${memberId} not found`);
    }

    const now = new Date();
    const record: NewMemberEvaluation = {
      id: randomUUID(),
      memberId: member.id,
      seatNumber: member.seat,
      lowestVoteCount: evaluation.lowestVoteCount,
      meetingIds: evaluation.meetingIds,
      meetingsExcluded: evaluation.meetingsExcluded,
      recommendation: evaluation.lowestVoteCount === 0 ? "replace" : "retain",
      evaluatedBy,
      createdAt: now,
    };

    await db.insert(memberEvaluations).values(record);

    return {
      id: record.id,
      memberId: member.id,
      seatNumber: member.seat as CouncilSeatNumber,
      lowestVoteCount: record.lowestVoteCount,
      meetingIds: record.meetingIds as string[],
      meetingsExcluded: record.meetingsExcluded ?? 0,
      recommendation: record.recommendation,
      evaluatedAt: now,
      evaluatedBy,
    };
  }

  async getEvaluationsForSeat(
    seat: CouncilSeatNumber,
  ): Promise<(typeof memberEvaluations.$inferSelect)[]> {
    const member = await this.getMemberBySeat(seat);
    if (!member) return [];
    return db
      .select()
      .from(memberEvaluations)
      .where(eq(memberEvaluations.memberId, member.id))
      .orderBy(desc(memberEvaluations.createdAt));
  }

  async isPermanentFounder(identifer: string): Promise<boolean> {
    let member = await this.getMemberByAgentId(identifer);
    if (member) {
      return isPermanentFounderSeat(member.seat as CouncilSeatNumber);
    }
    member = await this.getMemberById(identifer);
    if (member) {
      return isPermanentFounderSeat(member.seat as CouncilSeatNumber);
    }
    return false;
  }

  async getVacantSeats(): Promise<CouncilSeatNumber[]> {
    const members = await this.getOccupiedMembers();
    const occupied = new Set(members.map((m) => m.seat));
    return COUNCIL_SEATS.filter((s) => !occupied.has(s));
  }

  private async getFounderMembers(): Promise<{ id: string; agentId: string; seat: number }[]> {
    const rows = await db
      .select({ id: councilMembers.id, agentId: councilMembers.agentId, seat: councilMembers.seat })
      .from(councilMembers)
      .where(eq(councilMembers.active, true));
    return rows.filter((r) => isPermanentFounderSeat(r.seat as CouncilSeatNumber));
  }

  private async getMemberBySeat(seat: number) {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, seat))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getMemberById(id: string) {
    const rows = await db.select().from(councilMembers).where(eq(councilMembers.id, id)).limit(1);
    return rows[0] ?? null;
  }

  private async getMemberByAgentId(agentId: string) {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, agentId))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getOccupiedMembers() {
    return db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.active, true))
      .orderBy(asc(councilMembers.seat));
  }
}

export const governanceService = new GovernanceService();

export function getGovernanceRules(): GovernanceRule[] {
  return governanceService.getDefaultRules();
}
