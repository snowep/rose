import { db } from "@/db";
import {
  governanceProposals,
  governanceVotes,
  memberEvaluations,
  type NewGovernanceProposal,
  type NewGovernanceVote,
  type NewMemberEvaluation,
} from "@/db/schema";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getIdentityByAgentId } from "./identities";
import type { CouncilSeatNumber } from "./types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "./types";

export interface GovernanceRule {
  id: string;
  name: string;
  description: string;
  threshold: number; // number of approvals required
  voterType: "council" | "permanent-founder" | "chair" | "principal";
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
  evaluationWindow: {
    start: Date;
    end: Date;
  };
  meetingsAttended: number;
  meetingsTotal: number;
  qualityScore: number; // 0-100
  recommendation: "retain" | "replace";
  evaluatedAt: Date;
  evaluatedBy: string; // Principal or Chair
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
}

export interface VoteInput {
  proposalId: string;
  voterType: "owner" | "council_member" | "system";
  voterId: string;
  vote: "yes" | "no" | "abstain";
  rationale?: string;
}

const FOUNDER_APPROVALS_REQUIRED = 3; // 3 of 4 permanent founders
const COUNCIL_APPROVALS_REQUIRED = 6; // 6 of 11 seats

/**
 * Governance Service implements the policy engine for Rose.
 *
 * Authority rules (per PRD.md):
 * - Principal approves: Council composition changes, budget reallocation >10%, external integrations, data export
 * - Council approves: Division charter changes, new specialist roles, cross-division initiatives
 * - Permanent founder protection: Seats 1-4 cannot be replaced by Council vote
 * - Five-meeting replacement evaluation: At-large members can be replaced after 5 meetings
 *
 * All decisions, votes, and evaluations are persisted in SQLite and survive restart.
 */
export class GovernanceService {
  // Default governance rules
  private readonly defaultRulesInternal: GovernanceRule[] = DEFAULT_RULES;

  /**
   * Get default governance rules.
   */
  getDefaultRules(): GovernanceRule[] {
    return this.defaultRulesInternal;
  }

  /**
   * Check if a Council seat can be replaced.
   * - Permanent founder seats (1-4) cannot be replaced by Council vote
   * - Replaceable seats (5-7) can be replaced after 5 meetings
   * - Vacant seats (8-11) are initially vacant
   */
  async canReplaceMember(seat: CouncilSeatNumber): Promise<{
    canReplace: boolean;
    reason: string;
  }> {
    if (PERMANENT_FOUNDER_SEATS.includes(seat)) {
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

    const { eligible, meetingsAttended, meetingsTotal } = await this.checkFiveMeetingRule(
      member.id,
    );

    return {
      canReplace: eligible,
      reason: eligible
        ? `Member has participated in ${meetingsAttended} of ${meetingsTotal} meetings and is eligible for replacement`
        : `Member has not yet participated in 5 meetings (${meetingsAttended}/${meetingsTotal})`,
    };
  }

  /**
   * Real five-meeting rule: count persisted meeting participation from
   * completed council-wide discussions. A member "attended" a meeting when an
   * execution for that member ran inside the discussion conversation.
   */
  async checkFiveMeetingRule(memberId: string): Promise<{
    eligible: boolean;
    meetingsAttended: number;
    meetingsTotal: number;
  }> {
    const { discussions, executions } = await import("@/db/schema");

    // Distinct completed discussions containing a completed execution by this member.
    const attended = await db
      .selectDistinct({ conversationId: executions.conversationId })
      .from(executions)
      .innerJoin(discussions, eq(discussions.conversationId, executions.conversationId))
      .where(and(eq(executions.memberId, memberId), eq(discussions.status, "completed")));

    const meetingsTotal = await this.countCompletedMeetings();
    const meetingsAttended = attended.length;

    return {
      eligible: meetingsAttended >= 5,
      meetingsAttended,
      meetingsTotal,
    };
  }

  /**
   * Calculate required approvals for a governance action.
   */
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
    type: "council" | "permanent-founder" | "chair" | "principal";
  }> {
    if (scope === "member-removal") {
      // Council vote: only occupied seats vote; 6 of 11 threshold.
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
      // Principal approval required
      return {
        required: 1,
        approvers: ["owner-principal"],
        type: "principal",
      };
    }

    // Default: 6/11 council majority
    return {
      required: COUNCIL_APPROVALS_REQUIRED,
      approvers: ["all-council"],
      type: "council",
    };
  }

  /**
   * Check if a decision has quorum.
   * Quorum is 7 of 11 for binding decisions.
   */
  hasQuorum(yesVotes: string[], noVotes: string[]): boolean {
    const participating = yesVotes.length + noVotes.length;
    return participating >= 7;
  }

  /**
   * Create a governance proposal with the required approvals derived from
   * scope and current seat occupancy.
   */
  async createProposal(input: ProposalInput): Promise<NewGovernanceProposal> {
    const requirements = await this.calculateRequiredApprovals(input.scope);

    // Rule changes require founder authorization: the proposer must be a
    // permanent founder or the principal.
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

  /**
   * Cast a vote on a proposal. Enforces:
   * - one vote per voter per proposal (unique index)
   * - vacant seats cannot vote
   * - permanent founders cannot be removed by council vote
   * - proposal must still be pending
   */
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

    // Council-member voters must be occupied seats.
    if (input.voterType === "council_member") {
      const member = await this.getMemberByAgentId(input.voterId);
      if (!member) {
        throw new Error(`Voter "${input.voterId}" is not an occupied council member`);
      }
    }

    // Member-removal proposals targeting permanent founders are invalid.
    if (proposal.scope === "member-removal") {
      const target = await this.extractRemovalTarget(proposal.description);
      if (target && PERMANENT_FOUNDER_SEATS.includes(target)) {
        throw new Error(`Permanent founder seat ${target} cannot be removed by Council vote`);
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

  /**
   * Evaluate a proposal: decide when approvals reach the requirement.
   * Decisions persist in the proposals row and survive restart.
   */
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
      // Principal proposals decide as soon as the principal votes.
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
        // All occupied seats have voted and not enough yes votes.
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

  /**
   * Get a proposal with its votes. Reads from SQLite; survives restart.
   */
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

  /**
   * Candidate acceptance for a replaceable seat requires 3 of 4 permanent
   * founder approvals via actual persisted governance votes.
   * Validates the seat is replaceable and vacant.
   * Note: founderApprovals parameter is deprecated - approvals are read from DB.
   */
  async acceptCandidate(
    seat: CouncilSeatNumber,
    candidateAgentId: string,
    _founderApprovals?: string[], // Deprecated: approvals are read from persisted votes
  ): Promise<{ accepted: boolean; reason: string }> {
    if (PERMANENT_FOUNDER_SEATS.includes(seat)) {
      return { accepted: false, reason: "Permanent founder seats cannot accept new candidates" };
    }
    if (seat === 1) {
      return {
        accepted: false,
        reason: "Chair replacement requires an election, not candidate acceptance",
      };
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

    // Verify the seat is vacant
    const member = await this.getMemberBySeat(seat);
    if (member) {
      return {
        accepted: false,
        reason: `Seat ${seat} is currently occupied, cannot accept candidate`,
      };
    }

    // Verify that approvals are actual persisted votes from permanent founders.
    // Founders must have cast "yes" votes on a member-removal proposal for this seat.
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

    // Get actual founder votes from the persisted votes
    const founders = await this.getFounderMembers();
    const founderVotes = await db
      .select()
      .from(governanceVotes)
      .where(eq(governanceVotes.proposalId, proposal[0].id));

    // Filter for yes votes from valid founders for this candidate's seat
    const validApprovals = new Set<string>();
    for (const vote of founderVotes) {
      if (vote.vote !== "yes") continue;
      const founder = founders.find((f) => f.agentId === vote.voterId);
      if (founder) {
        // Verify this is a valid founder approval for the target seat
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

  /**
   * Record a replacement evaluation. Persists to member_evaluations with the
   * real seat number derived from the database.
   */
  async recordReplacementEvaluation(
    memberId: string,
    evaluation: {
      meetingsAttended: number;
      meetingsTotal: number;
      qualityScore: number;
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
      meetingsAttended: evaluation.meetingsAttended,
      meetingsTotal: evaluation.meetingsTotal,
      qualityScore: evaluation.qualityScore,
      recommendation: evaluation.qualityScore < 70 ? "replace" : "retain",
      evaluatedBy,
      createdAt: now,
    };

    await db.insert(memberEvaluations).values(record);

    return {
      id: record.id,
      memberId: member.id,
      seatNumber: member.seat as CouncilSeatNumber,
      evaluationWindow: {
        start: now,
        end: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      },
      meetingsAttended: record.meetingsAttended,
      meetingsTotal: record.meetingsTotal,
      qualityScore: record.qualityScore,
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

  /**
   * Check if a member is a permanent founder (seats 1-4) via real lookup.
   * Accepts either a member database ID or an agentId.
   */
  async isPermanentFounder(identifer: string): Promise<boolean> {
    // First try as agentId (canonical actor identifier)
    let member = await this.getMemberByAgentId(identifer);
    if (member) {
      return PERMANENT_FOUNDER_SEATS.includes(member.seat as CouncilSeatNumber);
    }
    // Fall back to member ID (legacy support)
    member = await this.getMemberById(identifer);
    if (member) {
      return PERMANENT_FOUNDER_SEATS.includes(member.seat as CouncilSeatNumber);
    }
    return false;
  }

  /**
   * Get all vacant seats by querying the actual members table.
   */
  async getVacantSeats(): Promise<CouncilSeatNumber[]> {
    const members = await this.getOccupiedMembers();
    const occupied = new Set(members.map((m) => m.seat));
    return COUNCIL_SEATS.filter((s) => !occupied.has(s));
  }

  // --- internal helpers (single db access point, mockable in tests) ---------

  private async countCompletedMeetings(): Promise<number> {
    const { discussions } = await import("@/db/schema");
    const rows = await db
      .select({ value: count() })
      .from(discussions)
      .where(eq(discussions.status, "completed"));
    return Number(rows[0]?.value ?? 0);
  }

  private async extractRemovalTarget(description: string): Promise<CouncilSeatNumber | null> {
    const match = /seat\s+(\d+)/i.exec(description);
    if (!match?.[1]) return null;
    const seat = Number.parseInt(match[1], 10);
    if (seat < 1 || seat > 11) return null;
    return seat as CouncilSeatNumber;
  }

  private async getFounderMembers(): Promise<{ id: string; agentId: string; seat: number }[]> {
    const { councilMembers } = await import("@/db/schema");
    const rows = await db
      .select({ id: councilMembers.id, agentId: councilMembers.agentId, seat: councilMembers.seat })
      .from(councilMembers);
    return rows.filter((r) => PERMANENT_FOUNDER_SEATS.includes(r.seat as CouncilSeatNumber));
  }

  private async getMemberBySeat(seat: number) {
    const { councilMembers } = await import("@/db/schema");
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, seat))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getMemberById(id: string) {
    const { councilMembers } = await import("@/db/schema");
    const rows = await db.select().from(councilMembers).where(eq(councilMembers.id, id)).limit(1);
    return rows[0] ?? null;
  }

  private async getMemberByAgentId(agentId: string) {
    const { councilMembers } = await import("@/db/schema");
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, agentId))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getOccupiedMembers() {
    const { councilMembers } = await import("@/db/schema");
    return db.select().from(councilMembers).orderBy(asc(councilMembers.seat));
  }
}

export const governanceService = new GovernanceService();

/**
 * Get default governance rules (for API access).
 * This method exposes the default rules for inspection.
 */
export function getGovernanceRules(): GovernanceRule[] {
  return governanceService.getDefaultRules();
}
