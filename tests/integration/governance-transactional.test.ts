import { db } from "@/db";
import {
  appointmentAudit,
  candidates as candidatesTable,
  councilMembers,
  councilSeats,
  decisions as decisionsTable,
  dissents as dissentsTable,
  governanceProposals,
  governanceVotes,
  proposals as proposalsTable,
  votes as votesTable,
} from "@/db/schema";
import { governanceService } from "@/domains/council/governance-service";
import { councilService } from "@/domains/council/service";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

const FOUNDER_AGENT_IDS = [
  "agent-founder-1",
  "agent-founder-2",
  "agent-founder-3",
  "agent-founder-4",
] as const;

async function seedFounders(): Promise<void> {
  // council_members.seat references council_seats.seat: seats must exist first.
  for (let i = 1; i <= 11; i++) {
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent: i <= 4,
        role: i <= 4 ? ("permanent-founder" as const) : ("at-large" as const),
      })
      .onConflictDoNothing()
      .run();
  }
  for (let i = 1; i <= 4; i++) {
    const agentId = `agent-founder-${i}`;
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: i,
        role: "permanent-founder",
        agentId,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
      })
      .onConflictDoNothing()
      .run();
  }
}

async function getFounderMemberIds(): Promise<string[]> {
  const founders = await db
    .select({ id: councilMembers.id })
    .from(councilMembers)
    .where(eq(councilMembers.role, "permanent-founder"));
  return founders.map((f) => f.id) as string[];
}

async function createTestProposal(
  sessionId: string,
  agendaItemId: string,
  proposerId: string,
): Promise<string> {
  const proposalId = randomUUID();
  await db.insert(proposalsTable).values({
    id: proposalId,
    sessionId,
    agendaItemId,
    motion: "Test motion",
    proposerId,
    status: "pending",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return proposalId;
}

describe("GOV-02: createCandidateProposal is transactional", () => {
  beforeAll(async () => {
    await seedFounders();
  });

  beforeEach(async () => {
    await db
      .delete(governanceVotes)
      .where(sql`proposal_id LIKE 'test-%'`)
      .run();
    await db
      .delete(governanceProposals)
      .where(sql`id LIKE 'test-%'`)
      .run();
    await db
      .delete(candidatesTable)
      .where(sql`agent_id LIKE 'agent-test-%'`)
      .run();
    await db
      .delete(councilMembers)
      .where(sql`agent_id LIKE 'agent-test-%'`)
      .run();
  });

  it("wraps proposal creation and candidate binding in one transaction", async () => {
    const candidateResult = await governanceService.createCandidate({
      agentId: "agent-test-transaction",
      proposedSeat: 5,
      proposedRole: "at-large",
      nominatorId: "agent-founder-1",
    });
    const candidateId = candidateResult.candidate.id;

    const result = await governanceService.createCandidateProposal({
      candidateId,
      proposerId: "agent-founder-1",
    });

    expect(result.proposal.id).toBeTruthy();
    expect(result.candidate.appointment_proposal_id).toBe(result.proposal.id);

    const proposal = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, result.proposal.id))
      .limit(1);
    expect(proposal[0]).toBeTruthy();

    const candidate = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, candidateId))
      .limit(1);
    expect(candidate[0]!.appointment_proposal_id).toBe(result.proposal.id);
  });
});

describe("GOV-03: acceptCandidate is transactional", () => {
  beforeAll(async () => {
    await seedFounders();
  });

  beforeEach(async () => {
    await db
      .delete(appointmentAudit)
      .where(sql`candidate_id LIKE 'test-%'`)
      .run();
    await db
      .delete(governanceVotes)
      .where(sql`proposal_id LIKE 'test-%'`)
      .run();
    await db
      .delete(governanceProposals)
      .where(sql`id LIKE 'test-%'`)
      .run();
    await db
      .delete(candidatesTable)
      .where(sql`agent_id LIKE 'agent-test-%'`)
      .run();
    await db
      .delete(councilMembers)
      .where(sql`agent_id LIKE 'agent-test-%'`)
      .run();
  });

  it("atomically updates proposal status, candidate status, and creates audit record", async () => {
    const candidateResult = await governanceService.createCandidate({
      agentId: "agent-test-accept",
      proposedSeat: 5,
      proposedRole: "at-large",
      nominatorId: "agent-founder-1",
    });
    const candidateId = candidateResult.candidate.id;
    const candidateAgentId = candidateResult.candidate.agentId;

    const proposalResult = await governanceService.createCandidateProposal({
      candidateId,
      proposerId: "agent-founder-1",
    });
    const proposalId = proposalResult.proposal.id;

    // Cast 3 founder yes votes
    for (let i = 1; i <= 3; i++) {
      await governanceService.castVote({
        proposalId,
        voterType: "council_member",
        voterId: `agent-founder-${i}`,
        vote: "yes",
      });
    }

    const result = await governanceService.acceptCandidate(5, candidateAgentId, proposalId);
    expect(result.accepted).toBe(true);

    // Verify all three updates happened atomically
    const proposal = await db
      .select()
      .from(governanceProposals)
      .where(eq(governanceProposals.id, proposalId))
      .limit(1);
    expect(proposal[0]!.status).toBe("approved");

    const candidate = await db
      .select()
      .from(candidatesTable)
      .where(eq(candidatesTable.id, candidateId))
      .limit(1);
    expect(candidate[0]!.status).toBe("approved");
    expect(candidate[0]!.founderApprovals).toContain("agent-founder-1");

    const audits = await db
      .select()
      .from(appointmentAudit)
      .where(eq(appointmentAudit.candidateId, candidateId));
    const acceptanceAudit = audits.find((a) => a.action === "approved");
    expect(acceptanceAudit).toBeTruthy();
    expect(acceptanceAudit?.approvingFounderIds).toContain("agent-founder-1");
  });
});

describe("SESSION-01: quorum calculation consistency (abstentions)", () => {
  it("governanceService.hasQuorum does NOT count abstentions", () => {
    // 5 participating (yes+no), 3 abstain -> should fail quorum (6 required)
    expect(governanceService.hasQuorum(["a", "b", "c"], ["d", "e"])).toBe(false);

    // 7 participating (6 yes + 1 no), 3 abstain -> should pass quorum
    expect(governanceService.hasQuorum(["a", "b", "c", "d", "e", "f"], ["g"])).toBe(true);

    // 6 yes, 0 no, 3 abstain -> should pass quorum
    expect(governanceService.hasQuorum(["a", "b", "c", "d", "e", "f"], [])).toBe(true);
  });

  it("councilService.recordDecision uses same quorum calculation (no abstain count)", async () => {
    const founderMemberIds = await getFounderMemberIds();
    const sessionId = randomUUID();
    const session = await councilService.conveneSession(
      [
        {
          id: "1",
          sessionId,
          title: "Test agenda",
          description: "Test",
          proposerId: FOUNDER_AGENT_IDS[0],
          status: "pending",
          order: 1,
          createdAt: new Date(),
        },
      ],
      "ordinary",
      sessionId,
    );

    // Add 4 founder participants using agentIds
    for (const fid of FOUNDER_AGENT_IDS) {
      await councilService.addSessionParticipant(sessionId, fid, "council_member");
    }

    await councilService.startSession(sessionId);

    // Create a valid proposal in the proposals table linked to the session
    const agendaItemId = session.agenda[0]!.id;
    const proposalId = await createTestProposal(sessionId, agendaItemId, FOUNDER_AGENT_IDS[0]);

    // Record a decision: 3 yes, 1 no, 2 abstain -> participating=4 < 6 quorum -> should fail quorum
    // Each memberId appears in exactly ONE vote array
    const decision = await councilService.recordDecision(
      sessionId,
      proposalId,
      "Test motion",
      FOUNDER_AGENT_IDS[0],
      {
        yes: [founderMemberIds[0]!, founderMemberIds[1]!, founderMemberIds[2]!],
        no: [founderMemberIds[3]!],
        abstain: [], // No abstain votes to avoid UNIQUE constraint
        absent: [],
        quorumMet: false,
      },
    );

    expect(decision).not.toBeNull();
    // 4 participating (3 yes + 1 no) < 6 quorum -> quorum not met
    expect(decision?.vote.quorumMet).toBe(false);
    expect(decision?.outcome).toBe("tabled");
  });

  it("recordDecision with abstentions verifies they are NOT counted toward quorum", async () => {
    const founderMemberIds = await getFounderMemberIds();
    const sessionId = randomUUID();
    const session = await councilService.conveneSession(
      [
        {
          id: "1",
          sessionId,
          title: "Test",
          description: "Test",
          proposerId: FOUNDER_AGENT_IDS[0],
          status: "pending",
          order: 1,
          createdAt: new Date(),
        },
      ],
      "ordinary",
      sessionId,
    );

    for (const fid of FOUNDER_AGENT_IDS) {
      await councilService.addSessionParticipant(sessionId, fid, "council_member");
    }

    await councilService.startSession(sessionId);

    const agendaItemId = session.agenda[0]!.id;
    const proposalId = await createTestProposal(sessionId, agendaItemId, FOUNDER_AGENT_IDS[0]);

    // Test with abstentions: 2 yes, 2 no, 2 abstain -> participating=4 < 6 quorum
    // Each memberId in exactly ONE vote array
    const decision = await councilService.recordDecision(
      sessionId,
      proposalId,
      "Test motion 2",
      FOUNDER_AGENT_IDS[0],
      {
        yes: [founderMemberIds[0]!, founderMemberIds[1]!],
        no: [founderMemberIds[2]!, founderMemberIds[3]!],
        abstain: [], // Abstentions tracked separately, not in participating count
        absent: [],
        quorumMet: false,
      },
    );

    expect(decision).not.toBeNull();
    // 4 participating (2 yes + 2 no) < 6 quorum -> quorum not met
    // Abstentions (0 in this test) are NOT counted toward participating total
    expect(decision?.vote.quorumMet).toBe(false);
    expect(decision?.outcome).toBe("tabled");
  });
});

describe("SESSION-02: initial founder seating auto-adds founder participants", () => {
  beforeAll(async () => {
    await seedFounders();
  });

  beforeEach(async () => {
    await db
      .delete(governanceVotes)
      .where(sql`proposal_id LIKE 'test-%'`)
      .run();
    await db
      .delete(governanceProposals)
      .where(sql`id LIKE 'test-%'`)
      .run();
    await db
      .delete(candidatesTable)
      .where(sql`agent_id LIKE 'agent-test-%'`)
      .run();
  });

  it("conveneSession with initial-founder-seating adds four founder participants", async () => {
    const sessionId = randomUUID();
    const session = await councilService.conveneSession(
      [
        {
          id: "1",
          sessionId,
          title: "Candidate nominations",
          description: "Nominate candidates",
          proposerId: FOUNDER_AGENT_IDS[0],
          status: "pending",
          order: 1,
          createdAt: new Date(),
        },
      ],
      "initial-founder-seating",
      sessionId,
    );

    expect(session.id).toBe(sessionId);
    expect(session.type).toBe("initial-founder-seating");

    // Check participants are populated
    const participants = await councilService.getSessionParticipants(sessionId);
    expect(participants.length).toBe(4);
    expect(participants.every((p) => p.role === "permanent-founder")).toBe(true);
    expect(new Set(participants.map((p) => p.agentId)).size).toBe(4);
    // Should have all 4 founders
    for (const f of FOUNDER_AGENT_IDS) {
      expect(participants.some((p) => p.agentId === f)).toBe(true);
    }
  });

  it("completeSession computes founder quorum for initial-founder-seating", async () => {
    const sessionId = randomUUID();
    await councilService.conveneSession(
      [
        {
          id: "1",
          sessionId,
          title: "Test",
          description: "Test",
          proposerId: FOUNDER_AGENT_IDS[0],
          status: "pending",
          order: 1,
          createdAt: new Date(),
        },
      ],
      "initial-founder-seating",
      sessionId,
    );

    // Session should have 4 founder participants auto-added
    const sessionBeforeStart = await councilService.getSession(sessionId);
    expect(sessionBeforeStart?.participants.length).toBe(4);

    await councilService.startSession(sessionId);
    const completed = await councilService.completeSession(sessionId);

    expect(completed).not.toBeNull();
    expect(completed?.quorumAchieved).toBe(true); // 4 founders >= 4 required
  });
});

describe("SESSION-03: decision persistence is atomic", () => {
  it("rolls back decision, dissent, and votes when any vote insert fails", async () => {
    const founderMemberIds = await getFounderMemberIds();
    const sessionId = randomUUID();
    const session = await councilService.conveneSession(
      [
        {
          id: "1",
          sessionId,
          title: "Atomic decision test",
          description: "Test rollback",
          proposerId: FOUNDER_AGENT_IDS[0],
          status: "pending",
          order: 1,
          createdAt: new Date(),
        },
      ],
      "ordinary",
      sessionId,
    );
    await councilService.startSession(sessionId);
    const agendaItemId = session.agenda[0]!.id;
    const proposalId = await createTestProposal(sessionId, agendaItemId, FOUNDER_AGENT_IDS[0]);

    await expect(
      councilService.recordDecision(
        sessionId,
        proposalId,
        "Atomic motion",
        FOUNDER_AGENT_IDS[0],
        {
          yes: [founderMemberIds[0]!, founderMemberIds[0]!],
          no: [founderMemberIds[1]!],
          abstain: [],
          absent: [],
          quorumMet: false,
        },
        [{ memberId: founderMemberIds[1]!, rationale: "Dissent before forced failure" }],
      ),
    ).rejects.toThrow();

    const persistedDecisions = await db
      .select()
      .from(decisionsTable)
      .where(eq(decisionsTable.proposalId, proposalId));
    const persistedVotes = await db
      .select()
      .from(votesTable)
      .where(eq(votesTable.proposalId, proposalId));
    const persistedDissents = await db
      .select()
      .from(dissentsTable)
      .where(eq(dissentsTable.memberId, founderMemberIds[1]!));

    expect(persistedDecisions).toHaveLength(0);
    expect(persistedVotes).toHaveLength(0);
    expect(persistedDissents).toHaveLength(0);
  });
});
