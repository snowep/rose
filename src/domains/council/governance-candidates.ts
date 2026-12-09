import { db } from "@/db";
import {
  appointmentAudit,
  candidates as candidatesTable,
  councilMembers,
  governanceProposals,
  governanceVotes,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { FOUNDER_APPROVALS_REQUIRED, isPermanentFounderSeat } from "./constants";
import {
  getFounderMembers,
  getMemberByAgentId,
  getMemberById,
  getMemberBySeat,
} from "./governance-queries";
import { calculateRequiredApprovals } from "./governance-rules";
import type { CouncilSeatNumber } from "./types";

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

export async function createProposal(
  input: ProposalInput,
): Promise<typeof governanceProposals.$inferInsert> {
  const requirements = await calculateRequiredApprovals(input.scope);

  if (input.scope === "rule-change") {
    const authorized =
      input.proposerId === "owner-principal" || (await isPermanentFounder(input.proposerId));
    if (!authorized) {
      throw new Error("Rule changes require authorization by a permanent founder or the Principal");
    }
  }

  const now = new Date();
  const proposal: typeof governanceProposals.$inferInsert = {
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

export async function castVote(
  input: VoteInput,
): Promise<{ recorded: boolean; proposalStatus: string }> {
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

  const eligibleVoterTypes = proposal.voterType === "principal" ? ["owner"] : ["council_member"];
  if (!eligibleVoterTypes.includes(input.voterType)) {
    throw new Error(
      `Voter type "${input.voterType}" is not eligible for proposal voter type "${proposal.voterType}"`,
    );
  }

  if (input.voterType === "council_member") {
    const member = await getMemberByAgentId(input.voterId);
    if (!member) {
      throw new Error(`Voter "${input.voterId}" is not an occupied council member`);
    }
    const memberRow = await db
      .select({ active: councilMembers.active })
      .from(councilMembers)
      .where(eq(councilMembers.id, member.id))
      .limit(1);
    if (!memberRow[0] || memberRow[0].active !== true) {
      throw new Error(`Voter "${input.voterId}" is not an active council member`);
    }
  }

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

  let vote: typeof governanceVotes.$inferInsert;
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

  const status = await evaluateProposal(input.proposalId);
  return { recorded: true, proposalStatus: status };
}

export async function evaluateProposal(proposalId: string): Promise<string> {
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
    const members = await db.select().from(councilMembers).where(eq(councilMembers.active, true));
    if (yesVotes.length >= proposal.requiredApprovals) {
      decided = "approved";
    } else if (votes.length >= members.length && yesVotes.length < proposal.requiredApprovals) {
      decided = "rejected";
    }
  } else if (proposal.voterType === "permanent-founder") {
    const founders = await getFounderMembers();
    const founderAgentIds = new Set(founders.map((f) => f.agentId));
    const founderYesVotes = votes.filter((v) => v.vote === "yes" && founderAgentIds.has(v.voterId));

    if (founderYesVotes.length >= FOUNDER_APPROVALS_REQUIRED) {
      if (proposal.scope !== "candidate-appointment") {
        decided = "approved";
      }
    } else {
      const founderVotes = votes.filter((v) => founderAgentIds.has(v.voterId));
      const founderNos = founderVotes.filter((v) => v.vote === "no").length;
      const maxPossibleYes = founderVotes.length - founderNos;
      if (founderVotes.length === founders.length && maxPossibleYes < FOUNDER_APPROVALS_REQUIRED) {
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

export async function getProposal(proposalId: string): Promise<{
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

export async function listProposals(): Promise<(typeof governanceProposals.$inferSelect)[]> {
  return db.select().from(governanceProposals).orderBy(desc(governanceProposals.createdAt));
}

export async function createCandidateProposal(input: {
  candidateId: string;
  proposerId: string;
  title?: string;
  description?: string;
}): Promise<{
  proposal: typeof governanceProposals.$inferSelect;
  candidate: typeof candidatesTable.$inferSelect;
}> {
  const candidate = await getCandidate(input.candidateId);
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

  const founders = await getFounderMembers();
  if (!founders.some((f) => f.agentId === input.proposerId)) {
    throw new Error(`Proposer ${input.proposerId} is not an active permanent founder`);
  }

  const proposalId = randomUUID();
  const now = new Date();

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

  const updatedCandidate = await getCandidate(candidate.id);
  if (!updatedCandidate) {
    throw new Error(`Candidate ${candidate.id} disappeared during proposal creation`);
  }
  return { proposal: created, candidate: updatedCandidate };
}

export async function acceptCandidate(
  seat: CouncilSeatNumber,
  candidateAgentId: string,
  proposalId: string,
): Promise<{ accepted: boolean; reason: string }> {
  if (isPermanentFounderSeat(seat)) {
    return { accepted: false, reason: "Permanent founder seats cannot accept new candidates" };
  }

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

  const member = await getMemberBySeat(seat);
  if (member) {
    return {
      accepted: false,
      reason: `Seat ${seat} is currently occupied, cannot accept candidate`,
    };
  }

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

  if (candidate.appointment_proposal_id !== proposalId) {
    return {
      accepted: false,
      reason: `Proposal ${proposalId} is not bound to candidate ${candidate.agentId}`,
    };
  }

  const founders = await getFounderMembers();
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

  try {
    return db.transaction((tx) => {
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
    await db
      .update(candidatesTable)
      .set({ status: "under_evaluation", updatedAt: now })
      .where(eq(candidatesTable.id, candidate.id))
      .run();
    throw error;
  }
}

export async function appointCandidate(
  candidateId: string,
  seat: CouncilSeatNumber,
  appointingFounderId: string,
  proposalId: string,
): Promise<{
  success: boolean;
  memberId: string;
  reason: string;
}> {
  if (isPermanentFounderSeat(seat)) {
    return {
      success: false,
      memberId: "",
      reason: `Seat ${seat} is a permanent founder seat; cannot appoint a new candidate`,
    };
  }

  const candidate = await getCandidate(candidateId);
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
  if (candidate.appointment_proposal_id !== proposalId) {
    return {
      success: false,
      memberId: "",
      reason: `Proposal ${proposalId} is not bound to candidate ${candidateId}`,
    };
  }

  const existingMember = await getMemberBySeat(seat);
  if (existingMember) {
    return {
      success: false,
      memberId: "",
      reason: `Seat ${seat} is already occupied by member ${existingMember.id}`,
    };
  }

  const founders = await getFounderMembers();
  const appointingFounder = founders.find((f) => f.agentId === appointingFounderId);
  if (!appointingFounder) {
    return {
      success: false,
      memberId: "",
      reason: `Founder ${appointingFounderId} is not an active permanent founder`,
    };
  }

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

  const existingAppointment = await db
    .select()
    .from(appointmentAudit)
    .where(
      and(eq(appointmentAudit.candidateId, candidateId), eq(appointmentAudit.action, "appointed")),
    )
    .limit(1);
  if (existingAppointment.length > 0) {
    return {
      success: false,
      memberId: "",
      reason: `Candidate ${candidateId} has already been appointed`,
    };
  }

  const now = new Date();
  const memberId = randomUUID();
  const auditId = randomUUID();

  return db.transaction((tx) => {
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

    tx.update(candidatesTable)
      .set({
        status: "appointed",
        approvedAt: now,
        appointedAt: now,
        updatedAt: now,
      })
      .where(eq(candidatesTable.id, candidateId))
      .run();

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

export async function createCandidate(input: {
  agentId: string;
  proposedSeat: CouncilSeatNumber;
  proposedRole: "permanent-founder" | "at-large";
  nominatorId: string;
  sessionId?: string;
}): Promise<{ candidate: typeof candidatesTable.$inferSelect; auditId: string }> {
  if (isPermanentFounderSeat(input.proposedSeat)) {
    throw new Error(
      `Seat ${input.proposedSeat} is a permanent founder seat; cannot nominate a new candidate`,
    );
  }

  const nominator = await getMemberByAgentId(input.nominatorId);
  if (
    !nominator ||
    !isPermanentFounderSeat(nominator.seat as CouncilSeatNumber) ||
    !nominator.active
  ) {
    throw new Error(`Nominator ${input.nominatorId} is not an active permanent founder`);
  }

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

  return db.transaction((tx) => {
    tx.insert(candidatesTable).values(candidate).run();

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

export async function evaluateCandidate(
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
    let founderApprovals: string[];
    if (candidate.appointment_proposal_id) {
      const founderVotes = await db
        .select()
        .from(governanceVotes)
        .where(eq(governanceVotes.proposalId, candidate.appointment_proposal_id));
      const founders = await getFounderMembers();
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

export async function rejectCandidate(
  candidateId: string,
  reason: string,
  actorId: string,
): Promise<typeof candidatesTable.$inferSelect> {
  return evaluateCandidate(candidateId, { status: "rejected", notes: reason }, actorId);
}

export async function withdrawCandidate(
  candidateId: string,
  reason: string,
  actorId: string,
): Promise<typeof candidatesTable.$inferSelect> {
  return evaluateCandidate(candidateId, { status: "withdrawn", notes: reason }, actorId);
}

export async function getCandidate(
  candidateId: string,
): Promise<typeof candidatesTable.$inferSelect | null> {
  const candidates = await db
    .select()
    .from(candidatesTable)
    .where(eq(candidatesTable.id, candidateId))
    .limit(1);
  return candidates[0] ?? null;
}

export async function listCandidates(): Promise<(typeof candidatesTable.$inferSelect)[]> {
  return db.select().from(candidatesTable).orderBy(desc(candidatesTable.createdAt));
}

export async function getCandidatesBySession(
  sessionId: string,
): Promise<(typeof candidatesTable.$inferSelect)[]> {
  return db
    .select()
    .from(candidatesTable)
    .where(eq(candidatesTable.nominatorId, sessionId))
    .orderBy(desc(candidatesTable.createdAt));
}

export async function getCandidatesByStatus(
  status: "nominated" | "under_evaluation" | "approved" | "rejected" | "appointed" | "withdrawn",
): Promise<(typeof candidatesTable.$inferSelect)[]> {
  return db
    .select()
    .from(candidatesTable)
    .where(eq(candidatesTable.status, status))
    .orderBy(desc(candidatesTable.createdAt));
}

export async function isPermanentFounder(identifer: string): Promise<boolean> {
  let member = await getMemberByAgentId(identifer);
  if (member) {
    return isPermanentFounderSeat(member.seat as CouncilSeatNumber);
  }
  member = await getMemberById(identifer);
  if (member) {
    return isPermanentFounderSeat(member.seat as CouncilSeatNumber);
  }
  return false;
}

export async function getVacantSeats(): Promise<CouncilSeatNumber[]> {
  const members = await db.select().from(councilMembers).where(eq(councilMembers.active, true));
  const occupied = new Set(members.map((m) => m.seat));
  const allSeats = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  return allSeats.filter((s) => !occupied.has(s)) as CouncilSeatNumber[];
}
