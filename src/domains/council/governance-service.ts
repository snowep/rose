import { db } from "@/db";
import {
  appointmentAudit,
  candidates as candidatesTable,
  councilMembers,
  councilSessions,
  governanceProposals,
  governanceVotes,
  memberEvaluations,
  proposals,
  votes,
  type NewGovernanceProposal,
  type NewGovernanceVote,
  type NewMemberEvaluation,
} from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  COUNCIL_APPROVALS_REQUIRED,
  COUNCIL_QUORUM,
  COUNCIL_SEATS,
  FIVE_MEETING_WINDOW,
  FOUNDER_APPROVALS_REQUIRED,
  isPermanentFounderSeat,
} from "./constants";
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

function normalizeFounderApprovals(value: unknown): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return [];
}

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
    | "data-export"
    | "candidate-appointment";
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
    // Get the member to check active status at session time
    const member = await this.getMemberById(memberId);
    if (!member) {
      throw new Error(`Member ${memberId} not found`);
    }

    // Get completed ordinary sessions with quorum achieved (the canonical meeting model)
    // most recent first. Only ordinary sessions with quorum achieved count.
    const completedSessions = await db
      .select({ id: councilSessions.id, closedAt: councilSessions.closedAt })
      .from(councilSessions)
      .where(
        and(
          eq(councilSessions.status, "closed"),
          eq(councilSessions.type, "ordinary"),
          eq(councilSessions.quorumAchieved, true),
        ),
      )
      .orderBy(desc(councilSessions.closedAt))
      .limit(FIVE_MEETING_WINDOW);

    if (completedSessions.length === 0) {
      return {
        eligible: false,
        lowestVoteCount: 0,
        meetingsIncluded: 0,
        meetingIds: [],
        meetingsExcluded: 0,
      };
    }

    const meetingIds = completedSessions.map((s) => s.id);

    // For each meeting, count substantive votes (yes + no only, exclude abstain)
    // by this member via the votes table -> proposals -> sessions chain.
    const voteCounts: number[] = [];
    let meetingsExcluded = 0;

    for (const meetingId of meetingIds) {
      const memberVotes = await db
        .select({ vote: votes.vote })
        .from(votes)
        .innerJoin(proposals, eq(votes.proposalId, proposals.id))
        .where(
          and(
            eq(proposals.sessionId, meetingId),
            eq(votes.memberId, memberId),
            // Only count substantive votes (yes/no), not abstain
            inArray(votes.vote, ["yes", "no"]),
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
      | "data-export"
      | "candidate-appointment",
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

    if (scope === "candidate-appointment") {
      const founders = await this.getFounderMembers();
      return {
        required: FOUNDER_APPROVALS_REQUIRED,
        approvers: founders.map((f) => f.agentId),
        type: "permanent-founder",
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

    // Validate that the voter type matches the proposal's required voter type.
    // "council" and "permanent-founder" proposals are cast by council_member voters
    // (founders vote as council members); "principal" proposals are cast by the owner.
    const eligibleVoterTypes = proposal.voterType === "principal" ? ["owner"] : ["council_member"];
    if (!eligibleVoterTypes.includes(input.voterType)) {
      throw new Error(
        `Voter type "${input.voterType}" is not eligible for proposal voter type "${proposal.voterType}"`,
      );
    }

    // Validate voter eligibility based on proposal voter type
    if (input.voterType === "council_member") {
      const member = await this.getMemberByAgentId(input.voterId);
      if (!member) {
        throw new Error(`Voter "${input.voterId}" is not an occupied council member`);
      }
      // Inactive members cannot vote
      const memberRow = await db
        .select({ active: councilMembers.active })
        .from(councilMembers)
        .where(eq(councilMembers.id, member.id))
        .limit(1);
      if (!memberRow[0] || memberRow[0].active !== true) {
        throw new Error(`Voter "${input.voterId}" is not an active council member`);
      }
    }

    // For founder-controlled proposals, only active permanent founders may vote
    if (proposal.voterType === "permanent-founder") {
      const founder = await db
        .select({ id: councilMembers.id, active: councilMembers.active, seat: councilMembers.seat })
        .from(councilMembers)
        .where(and(eq(councilMembers.agentId, input.voterId), eq(councilMembers.active, true)))
        .limit(1);
      if (!founder[0] || !isPermanentFounderSeat(founder[0].seat as CouncilSeatNumber)) {
        throw new Error(`Voter "${input.voterId}" is not an active permanent founder`);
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
      // Only active permanent founders may vote; count their yes votes.
      const founders = await this.getFounderMembers();
      const founderAgentIds = new Set(founders.map((f) => f.agentId));
      const founderYesVotes = votes.filter(
        (v) => v.vote === "yes" && founderAgentIds.has(v.voterId),
      );

      if (founderYesVotes.length >= FOUNDER_APPROVALS_REQUIRED) {
        // For candidate-appointment proposals, do NOT auto-approve.
        // The proposal stays "pending" until acceptCandidate() explicitly approves it.
        if (proposal.scope !== "candidate-appointment") {
          decided = "approved";
        }
      } else {
        // Reject if all founders have voted and yes votes cannot reach threshold
        const founderVotes = votes.filter((v) => founderAgentIds.has(v.voterId));
        const founderNos = founderVotes.filter((v) => v.vote === "no").length;
        const maxPossibleYes = founderVotes.length - founderNos;
        if (
          founderVotes.length === founders.length &&
          maxPossibleYes < FOUNDER_APPROVALS_REQUIRED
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

  /**
   * Create the single appointment proposal for a candidate and bind it to the
   * candidate record in the same transaction. Founder votes are then cast on
   * this exact proposal, which prevents proposal/seat/candidate mix-ups.
   */
  async createCandidateProposal(input: {
    candidateId: string;
    proposerId: string;
    title?: string;
    description?: string;
  }): Promise<{
    proposal: typeof governanceProposals.$inferSelect;
    candidate: typeof candidatesTable.$inferSelect;
  }> {
    const candidate = await this.getCandidate(input.candidateId);
    if (!candidate) {
      throw new Error(`Candidate ${input.candidateId} not found`);
    }
    if (candidate.status !== "nominated" && candidate.status !== "under_evaluation") {
      throw new Error(`Candidate ${input.candidateId} is not eligible for an appointment proposal`);
    }
    if (candidate.appointment_proposal_id) {
      throw new Error(
        `Candidate ${input.candidateId} already has appointment proposal ${candidate.appointment_proposal_id}`,
      );
    }

    const founders = await this.getFounderMembers();
    if (!founders.some((f) => f.agentId === input.proposerId)) {
      throw new Error(`Proposer ${input.proposerId} is not an active permanent founder`);
    }

    const proposalId = randomUUID();
    const now = new Date();

    // GOV-02: Create the proposal and bind it to the candidate in a single
    // transaction so a trigger abort on the candidate update rolls back the
    // proposal insert as well.
    const created = db.transaction((tx) => {
      const insertResult = tx
        .insert(governanceProposals)
        .values({
          id: proposalId,
          scope: "candidate-appointment",
          title: input.title ?? `Appoint ${candidate.agentId} to seat ${candidate.proposedSeat}`,
          description:
            input.description ??
            `Founder approval for appointing ${candidate.agentId} to Council seat ${candidate.proposedSeat}`,
          status: "pending",
          requiredApprovals: FOUNDER_APPROVALS_REQUIRED,
          voterType: "permanent-founder",
          proposerId: input.proposerId,
          targetSeat: candidate.proposedSeat,
          targetMemberId: null,
          decidedAt: null,
          createdAt: now,
        })
        .run();
      if (!insertResult.changes) throw new Error("Failed to create candidate appointment proposal");

      const proposal = tx
        .select()
        .from(governanceProposals)
        .where(eq(governanceProposals.id, proposalId))
        .get();
      if (!proposal) throw new Error("Failed to retrieve created proposal");

      tx.update(candidatesTable)
        .set({ appointment_proposal_id: proposal.id, updatedAt: now })
        .where(eq(candidatesTable.id, candidate.id))
        .run();

      return proposal;
    });

    const updatedCandidate = await this.getCandidate(candidate.id);
    if (!updatedCandidate) {
      throw new Error(`Candidate ${candidate.id} disappeared during proposal creation`);
    }
    return { proposal: created, candidate: updatedCandidate };
  }

  async acceptCandidate(
    seat: CouncilSeatNumber,
    candidateAgentId: string,
    proposalId: string,
  ): Promise<{ accepted: boolean; reason: string }> {
    if (isPermanentFounderSeat(seat)) {
      return { accepted: false, reason: "Permanent founder seats cannot accept new candidates" };
    }

    // Candidates are looked up from persisted candidate data, not the static
    // identity registry. A candidate need not pre-exist as a Council identity.
    const candidates = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.agentId, candidateAgentId))
      .limit(1);
    const candidate = candidates[0];
    if (!candidate) {
      return {
        accepted: false,
        reason: `Candidate "${candidateAgentId}" not found in candidate registry`,
      };
    }
    if (candidate.proposedSeat !== seat) {
      return {
        accepted: false,
        reason: `Candidate proposed seat ${candidate.proposedSeat}, not ${seat}`,
      };
    }
    if (candidate.status !== "nominated" && candidate.status !== "under_evaluation") {
      return {
        accepted: false,
        reason: `Candidate status is "${candidate.status}", not nominatable`,
      };
    }

    const member = await this.getMemberBySeat(seat);
    if (member) {
      return {
        accepted: false,
        reason: `Seat ${seat} is currently occupied, cannot accept candidate`,
      };
    }

    // Verify the proposal exists and is for this candidate's appointment
    const proposals = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, proposalId))
      .limit(1);
    const proposal = proposals[0];
    if (!proposal) {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} not found`,
      };
    }
    if (proposal.status !== "pending") {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} is already ${proposal.status}`,
      };
    }

    // GOV-08: Verify the proposal actually refers to this candidate's appointment
    // — the candidate appointment scope, the proposed seat, and the candidate binding.
    if (proposal.scope !== "candidate-appointment") {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} is not a candidate-appointment proposal (scope: ${proposal.scope})`,
      };
    }
    if (proposal.targetSeat === null || proposal.targetSeat !== seat) {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} targets seat ${proposal.targetSeat}, not ${seat}`,
      };
    }
    // A proposal may only be accepted for one candidate; reject reuse for another.
    const boundCandidates = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.appointment_proposal_id, proposalId))
      .limit(1);
    if (
      boundCandidates[0] &&
      boundCandidates[0].id !== candidate.id &&
      (boundCandidates[0].status === "approved" || boundCandidates[0].status === "appointed")
    ) {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} is already bound to candidate ${boundCandidates[0].agentId}`,
      };
    }

    // Ensure this candidate is bound to the proposal
    if (candidate.appointment_proposal_id !== proposalId) {
      return {
        accepted: false,
        reason: `Proposal ${proposalId} is not bound to candidate ${candidate.agentId}`,
      };
    }

    // Count yes votes from active permanent founders ON THIS PROPOSAL ONLY
    const founders = await this.getFounderMembers();
    const founderVotes = await db
      .select()
      .from(governanceVotes)
      .where(
        and(
          eq(governanceVotes.proposalId, proposalId),
          eq(governanceVotes.voterType, "council_member"),
          eq(governanceVotes.vote, "yes"),
        ),
      );
    const validApprovals = new Set<string>();
    for (const vote of founderVotes) {
      if (founders.some((f) => f.agentId === vote.voterId)) {
        validApprovals.add(vote.voterId);
      }
    }

    if (validApprovals.size < FOUNDER_APPROVALS_REQUIRED) {
      return {
        accepted: false,
        reason: `Candidate acceptance requires ${FOUNDER_APPROVALS_REQUIRED} permanent founder approvals on proposal ${proposalId} (got ${validApprovals.size})`,
      };
    }

    const now = new Date();
    const approvalList = Array.from(validApprovals);

    // GOV-01: Transactional acceptance - proposal, candidate, and audit all in one transaction.
    // If the audit trigger aborts, we catch the error, return the candidate to
    // "under_evaluation" so it can be re-evaluated, then re-throw.
    try {
      return db.transaction((tx) => {
        // Transition the proposal to "approved" now that the candidate is accepted.
        tx.update(governanceProposals)
          .set({ status: "approved", decidedAt: now })
          .where(eq(governanceProposals.id, proposalId))
          .run();

        tx.update(candidatesTable)
          .set({
            status: "approved",
            founderApprovals: approvalList,
            appointment_proposal_id: proposalId,
            approvedAt: now,
            updatedAt: now,
          })
          .where(eq(candidatesTable.id, candidate.id))
          .run();

        // Create audit record for the acceptance
        tx.insert(appointmentAudit)
          .values({
            id: randomUUID(),
            candidateId: candidate.id,
            targetSeat: seat,
            action: "approved",
            actorId: candidate.nominatorId,
            actorType: "council_member",
            approvingFounderIds: JSON.stringify(approvalList),
            resultingMembershipId: null,
            details: JSON.stringify({
              sessionId: candidate.session_id ?? candidate.nominatorId,
              proposalId,
              approvalsCount: validApprovals.size,
            }),
            createdAt: now,
          })
          .run();
        return {
          accepted: true,
          reason: `Candidate ${candidateAgentId} approved for seat ${seat} with ${validApprovals.size} founder approvals on proposal ${proposalId}`,
        };
      });
    } catch (error) {
      // The audit trigger aborted the transaction. The rollback restored the
      // pre-acceptance state (candidate status "nominated"). Per GOV-01, a
      // failed acceptance must leave the candidate "under_evaluation" so it
      // remains eligible for re-evaluation.
      await db
        .update(candidatesTable)
        .set({ status: "under_evaluation", updatedAt: now })
        .where(eq(candidatesTable.id, candidate.id))
        .run();
      throw error;
    }
  }

  async appointCandidate(
    candidateId: string,
    seat: CouncilSeatNumber,
    appointingFounderId: string,
    proposalId: string,
  ): Promise<{
    success: boolean;
    memberId: string;
    reason: string;
  }> {
    // GOV-01: Permanent founder seats (1-4) cannot accept new candidates
    if (isPermanentFounderSeat(seat)) {
      return {
        success: false,
        memberId: "",
        reason: `Seat ${seat} is a permanent founder seat; cannot appoint a new candidate`,
      };
    }

    // 1. Verify candidate exists and is eligible
    const candidate = await this.getCandidate(candidateId);
    if (!candidate) {
      return {
        success: false,
        memberId: "",
        reason: `Candidate ${candidateId} not found`,
      };
    }

    if (candidate.status !== "approved") {
      return {
        success: false,
        memberId: "",
        reason: `Candidate ${candidateId} is not approved (status: ${candidate.status})`,
      };
    }

    if (candidate.proposedSeat !== seat) {
      return {
        success: false,
        memberId: "",
        reason: `Candidate ${candidateId} is proposed for seat ${candidate.proposedSeat}, not ${seat}`,
      };
    }

    // GOV-06: Enforce seat/role validation independently of client input
    if (isPermanentFounderSeat(seat) && candidate.proposedRole !== "permanent-founder") {
      return {
        success: false,
        memberId: "",
        reason: `Seat ${seat} is a permanent founder seat; candidate role must be "permanent-founder"`,
      };
    }
    if (!isPermanentFounderSeat(seat) && candidate.proposedRole === "permanent-founder") {
      return {
        success: false,
        memberId: "",
        reason: `Seat ${seat} is an at-large seat; candidate role must be "at-large"`,
      };
    }

    // 2. Verify the proposal exists and is pending or approved
    const proposals = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, proposalId))
      .limit(1);
    const proposal = proposals[0];
    if (!proposal) {
      return {
        success: false,
        memberId: "",
        reason: `Proposal ${proposalId} not found`,
      };
    }
    if (proposal.status !== "pending" && proposal.status !== "approved") {
      return {
        success: false,
        memberId: "",
        reason: `Proposal ${proposalId} is not pending or approved (status: ${proposal.status})`,
      };
    }

    // GOV-08: Verify the proposal actually refers to this candidate's appointment
    // — the candidate appointment scope, the proposed seat, and the candidate binding.
    if (proposal.scope !== "candidate-appointment") {
      return {
        success: false,
        memberId: "",
        reason: `Proposal ${proposalId} is not a candidate-appointment proposal (scope: ${proposal.scope})`,
      };
    }
    if (proposal.targetSeat === null || proposal.targetSeat !== seat) {
      return {
        success: false,
        memberId: "",
        reason: `Proposal ${proposalId} targets seat ${proposal.targetSeat}, not ${seat}`,
      };
    }
    // The proposal must be bound to this candidate (established at acceptance).
    if (candidate.appointment_proposal_id !== proposalId) {
      return {
        success: false,
        memberId: "",
        reason: `Proposal ${proposalId} is not bound to candidate ${candidateId}`,
      };
    }

    // 3. Verify the target seat is vacant (no active member)
    const existingMember = await this.getMemberBySeat(seat);
    if (existingMember) {
      return {
        success: false,
        memberId: "",
        reason: `Seat ${seat} is already occupied by member ${existingMember.id}`,
      };
    }

    // 4. Verify the appointing founder is an active permanent founder
    const founders = await this.getFounderMembers();
    const appointingFounder = founders.find((f) => f.agentId === appointingFounderId);
    if (!appointingFounder) {
      return {
        success: false,
        memberId: "",
        reason: `Founder ${appointingFounderId} is not an active permanent founder`,
      };
    }

    // 5. Count founder yes votes for this candidate's appointment ON THIS PROPOSAL ONLY
    const founderVotes = await db
      .select()
      .from(governanceVotes)
      .where(
        and(
          eq(governanceVotes.proposalId, proposalId),
          eq(governanceVotes.voterType, "council_member"),
          eq(governanceVotes.vote, "yes"),
        ),
      );

    const validApprovals = new Set<string>();
    for (const vote of founderVotes) {
      if (vote.vote !== "yes") continue;
      if (founders.some((f) => f.agentId === vote.voterId)) {
        validApprovals.add(vote.voterId);
      }
    }

    if (validApprovals.size < FOUNDER_APPROVALS_REQUIRED) {
      return {
        success: false,
        memberId: "",
        reason: `Candidate ${candidateId} has only ${validApprovals.size} founder approvals (need ${FOUNDER_APPROVALS_REQUIRED})`,
      };
    }

    // 5. Check if candidate already has a membership (prevent double appointment)
    const existingAppointment = await db
      .select()
      .from(appointmentAudit)
      .where(
        and(
          eq(appointmentAudit.candidateId, candidateId),
          eq(appointmentAudit.action, "appointed"),
        ),
      )
      .limit(1);
    if (existingAppointment.length > 0) {
      return {
        success: false,
        memberId: "",
        reason: `Candidate ${candidateId} has already been appointed`,
      };
    }

    // 6. Perform the appointment atomically
    const now = new Date();
    const memberId = randomUUID();
    const auditId = randomUUID();

    return db.transaction((tx) => {
      // Create the active membership record
      tx.insert(councilMembers)
        .values({
          id: memberId,
          seat,
          role: candidate.proposedRole,
          agentId: candidate.agentId,
          termStart: now,
          termEnd: null,
          electedAt: now,
          active: true,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      // Update candidate status to appointed
      tx.update(candidatesTable)
        .set({
          status: "appointed",
          approvedAt: now,
          appointedAt: now,
          updatedAt: now,
        })
        .where(eq(candidatesTable.id, candidateId))
        .run();

      // Create appointment audit record
      tx.insert(appointmentAudit)
        .values({
          id: auditId,
          candidateId,
          targetSeat: seat,
          action: "appointed",
          actorId: appointingFounderId,
          actorType: "council_member",
          approvingFounderIds: JSON.stringify(Array.from(validApprovals)),
          resultingMembershipId: memberId,
          details: JSON.stringify({
            sessionId: candidate.session_id ?? candidate.nominatorId,
            appointedBy: appointingFounderId,
            approvalsCount: validApprovals.size,
          }),
          createdAt: now,
        })
        .run();

      return {
        success: true,
        memberId,
        reason: `Candidate ${candidate.agentId} appointed to seat ${seat} as member ${memberId}`,
      };
    });
  }

  async createCandidate(input: {
    agentId: string;
    proposedSeat: CouncilSeatNumber;
    proposedRole: "permanent-founder" | "at-large";
    nominatorId: string;
    sessionId?: string;
  }): Promise<{ candidate: typeof candidatesTable.$inferSelect; auditId: string }> {
    // GOV-01: Permanent founder seats (1-4) cannot accept new candidates
    if (isPermanentFounderSeat(input.proposedSeat)) {
      throw new Error(
        `Seat ${input.proposedSeat} is a permanent founder seat; cannot nominate a new candidate`,
      );
    }

    // GOV-05: Validate the nominator is an active permanent founder
    const nominator = await this.getMemberByAgentId(input.nominatorId);
    if (
      !nominator ||
      !isPermanentFounderSeat(nominator.seat as CouncilSeatNumber) ||
      !nominator.active
    ) {
      throw new Error(`Nominator ${input.nominatorId} is not an active permanent founder`);
    }

    // Check for duplicate candidate (same agentId + proposedSeat)
    const existing = await db
      .select()
      .from(candidatesTable)
      .where(
        and(
          eq(candidatesTable.agentId, input.agentId),
          eq(candidatesTable.proposedSeat, input.proposedSeat),
        ),
      )
      .limit(1);
    if (existing.length > 0) {
      throw new Error(`Candidate "${input.agentId}" for seat ${input.proposedSeat} already exists`);
    }

    const now = new Date();
    const candidateId = randomUUID();
    const auditId = randomUUID();

    // GOV-06: Enforce seat/role validation — seats 1-4 are permanent-founder only,
    // seats 5-11 are at-large only.
    if (isPermanentFounderSeat(input.proposedSeat) && input.proposedRole !== "permanent-founder") {
      throw new Error(
        `Seat ${input.proposedSeat} is a permanent founder seat; role must be "permanent-founder"`,
      );
    }
    if (!isPermanentFounderSeat(input.proposedSeat) && input.proposedRole === "permanent-founder") {
      throw new Error(`Seat ${input.proposedSeat} is an at-large seat; role must be "at-large"`);
    }

    const candidate: typeof candidatesTable.$inferInsert = {
      id: candidateId,
      agentId: input.agentId,
      proposedSeat: input.proposedSeat,
      proposedRole: input.proposedRole,
      nominatorId: input.nominatorId,
      session_id: input.sessionId ?? null,
      status: "nominated",
      founderApprovals: JSON.stringify([]),
      approvalsRequired: FOUNDER_APPROVALS_REQUIRED,
      approvedAt: null,
      appointedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    // GOV-03: Candidate creation and nomination audit are transactional
    return db.transaction((tx) => {
      tx.insert(candidatesTable).values(candidate).run();

      // Create audit record for nomination
      tx.insert(appointmentAudit)
        .values({
          id: auditId,
          candidateId,
          targetSeat: input.proposedSeat,
          action: "nominated",
          actorId: input.nominatorId,
          actorType: "council_member",
          details: JSON.stringify({ sessionId: input.sessionId }),
          createdAt: now,
        })
        .run();

      return { candidate: candidate as typeof candidatesTable.$inferSelect, auditId };
    });
  }

  async evaluateCandidate(
    candidateId: string,
    evaluation: {
      status: "under_evaluation" | "approved" | "rejected" | "withdrawn";
      notes?: string;
    },
    evaluatedBy: string,
  ): Promise<typeof candidatesTable.$inferSelect> {
    const candidates = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, candidateId))
      .limit(1);
    const candidate = candidates[0];
    if (!candidate) {
      throw new Error(`Candidate ${candidateId} not found`);
    }

    const now = new Date();
    const updateData: typeof candidatesTable.$inferInsert = {
      ...candidate,
      status: evaluation.status,
      updatedAt: now,
    };

    if (evaluation.status === "approved") {
      // GOV-07: Derive founder approvals from persisted, eligible votes (the
      // authoritative source of truth) rather than the unsynchronized candidate
      // array. Falls back to the cached array when no proposal is linked.
      let founderApprovals: string[];
      if (candidate.appointment_proposal_id) {
        const founderVotes = await db
          .select()
          .from(governanceVotes)
          .where(eq(governanceVotes.proposalId, candidate.appointment_proposal_id));
        const founders = await this.getFounderMembers();
        const founderAgentIds = new Set(founders.map((f) => f.agentId));
        founderApprovals = [
          ...new Set(
            founderVotes
              .filter((v) => v.vote === "yes" && founderAgentIds.has(v.voterId))
              .map((v) => v.voterId),
          ),
        ];
      } else {
        founderApprovals = normalizeFounderApprovals(candidate.founderApprovals);
      }
      if (founderApprovals.length < FOUNDER_APPROVALS_REQUIRED) {
        throw new Error(
          `Candidate ${candidateId} requires ${FOUNDER_APPROVALS_REQUIRED} founder approvals (got ${founderApprovals.length})`,
        );
      }
      updateData.approvedAt = now;
    }

    await db.update(candidatesTable).set(updateData).where(eq(candidatesTable.id, candidateId));

    // Create audit record (under_evaluation is not a valid audit action, so skip it)
    if (evaluation.status !== "under_evaluation") {
      await db.insert(appointmentAudit).values({
        id: randomUUID(),
        candidateId,
        targetSeat: candidate.proposedSeat,
        action: evaluation.status as
          "nominated" | "approved" | "rejected" | "appointed" | "withdrawn",
        actorId: evaluatedBy,
        actorType: "council_member",
        details: JSON.stringify({ notes: evaluation.notes }),
        createdAt: now,
      });
    }

    const updated = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, candidateId))
      .limit(1);
    if (!updated[0]) {
      throw new Error(`Candidate ${candidateId} not found after update`);
    }
    return updated[0];
  }

  async rejectCandidate(
    candidateId: string,
    reason: string,
    actorId: string,
  ): Promise<typeof candidatesTable.$inferSelect> {
    return this.evaluateCandidate(candidateId, { status: "rejected", notes: reason }, actorId);
  }

  async withdrawCandidate(
    candidateId: string,
    reason: string,
    actorId: string,
  ): Promise<typeof candidatesTable.$inferSelect> {
    return this.evaluateCandidate(candidateId, { status: "withdrawn", notes: reason }, actorId);
  }

  async getCandidate(candidateId: string): Promise<typeof candidatesTable.$inferSelect | null> {
    const candidates = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, candidateId))
      .limit(1);
    return candidates[0] ?? null;
  }

  async listCandidates(): Promise<(typeof candidatesTable.$inferSelect)[]> {
    return db.select().from(candidatesTable).orderBy(desc(candidatesTable.createdAt));
  }

  async getCandidatesBySession(
    sessionId: string,
  ): Promise<(typeof candidatesTable.$inferSelect)[]> {
    return db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.nominatorId, sessionId))
      .orderBy(desc(candidatesTable.createdAt));
  }

  async getCandidatesByStatus(
    status: "nominated" | "under_evaluation" | "approved" | "rejected" | "appointed" | "withdrawn",
  ): Promise<(typeof candidatesTable.$inferSelect)[]> {
    return db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.status, status))
      .orderBy(desc(candidatesTable.createdAt));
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
