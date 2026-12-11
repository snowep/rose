import { db } from "@/db";
import {
  candidates as candidatesTable,
  councilMembers,
  councilSeats,
  governanceProposals,
  governanceVotes,
} from "@/db/schema";
import { governanceService } from "@/domains/council/governance-service";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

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

describe("permanent founder seat protection (GOV-01)", () => {
  beforeAll(async () => {
    await seedFounders();
  });

  // Clean up any leftover test data before each test
  beforeEach(async () => {
    await db
      .delete(governanceVotes)
      .where(sql`proposal_id LIKE 'legacy-%'`)
      .run();
    await db
      .delete(governanceProposals)
      .where(sql`id LIKE 'legacy-%'`)
      .run();
    await db
      .delete(candidatesTable)
      .where(sql`agent_id LIKE 'agent-legacy-%'`)
      .run();
    await db
      .delete(candidatesTable)
      .where(sql`agent_id LIKE 'agent-test-seat%'`)
      .run();
  });

  afterAll(async () => {
    // No persistent test data to clean up - all test data is created and cleaned up
    // within individual tests using unique identifiers.
  });

  // Service-level tests - createCandidate
  it("rejects createCandidate for seat 1 (permanent founder)", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-test-seat1",
        proposedSeat: 1,
        proposedRole: "permanent-founder",
        nominatorId: "agent-founder-1",
      }),
    ).rejects.toThrow(/permanent founder|permanent-founder seat/i);
  });

  it("rejects createCandidate for seat 2 (permanent founder)", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-test-seat2",
        proposedSeat: 2,
        proposedRole: "permanent-founder",
        nominatorId: "agent-founder-1",
      }),
    ).rejects.toThrow(/permanent founder|permanent-founder seat/i);
  });

  it("rejects createCandidate for seat 3 (permanent founder)", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-test-seat3",
        proposedSeat: 3,
        proposedRole: "permanent-founder",
        nominatorId: "agent-founder-1",
      }),
    ).rejects.toThrow(/permanent founder|permanent-founder seat/i);
  });

  it("rejects createCandidate for seat 4 (permanent founder)", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-test-seat4",
        proposedSeat: 4,
        proposedRole: "permanent-founder",
        nominatorId: "agent-founder-1",
      }),
    ).rejects.toThrow(/permanent founder|permanent-founder seat/i);
  });

  it("rejects createCandidate for seat 1 even with at-large role", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-test-seat1-atlarge",
        proposedSeat: 1,
        proposedRole: "at-large",
        nominatorId: "agent-founder-1",
      }),
    ).rejects.toThrow(/permanent founder|permanent-founder seat/i);
  });

  // Service-level tests - appointCandidate
  it("rejects appointCandidate for seat 1 even with fully valid candidate/proposal/votes", async () => {
    const legacyCandidateId = randomUUID();
    const legacyAgentId = "agent-legacy-seat1";
    const now = new Date();

    await db.insert(candidatesTable).values({
      id: legacyCandidateId,
      agentId: legacyAgentId,
      proposedSeat: 1,
      proposedRole: "permanent-founder",
      nominatorId: "agent-founder-1",
      session_id: null,
      status: "approved",
      founderApprovals: JSON.stringify(["agent-founder-1", "agent-founder-2", "agent-founder-3"]),
      approvalsRequired: 3,
      approvedAt: now,
      appointedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const legacyProposalId = randomUUID();
    await db.insert(governanceProposals).values({
      id: legacyProposalId,
      scope: "candidate-appointment",
      title: `Appoint ${legacyAgentId} to seat 1`,
      description: `Founder approval for appointing ${legacyAgentId} to Council seat 1`,
      status: "approved",
      requiredApprovals: 3,
      voterType: "permanent-founder",
      proposerId: "agent-founder-1",
      targetSeat: 1,
      targetMemberId: null,
      decidedAt: now,
      createdAt: now,
    });

    await db
      .update(candidatesTable)
      .set({ appointment_proposal_id: legacyProposalId })
      .where(eq(candidatesTable.id, legacyCandidateId))
      .run();

    for (let i = 1; i <= 3; i++) {
      await db.insert(governanceVotes).values({
        id: randomUUID(),
        proposalId: legacyProposalId,
        voterType: "council_member",
        voterId: `agent-founder-${i}`,
        vote: "yes",
        rationale: null,
        createdAt: now,
      });
    }

    const result = await governanceService.appointCandidate(
      legacyCandidateId,
      1,
      "agent-founder-1",
      legacyProposalId,
    );

    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/permanent founder|permanent-founder seat/i);

    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, legacyProposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, legacyProposalId)).run();
    await db.delete(candidatesTable).where(eq(candidatesTable.id, legacyCandidateId)).run();
  });

  it("rejects appointCandidate for seat 2 even with fully valid candidate/proposal/votes", async () => {
    const legacyCandidateId = randomUUID();
    const legacyAgentId = "agent-legacy-seat2";
    const now = new Date();

    await db.insert(candidatesTable).values({
      id: legacyCandidateId,
      agentId: legacyAgentId,
      proposedSeat: 2,
      proposedRole: "permanent-founder",
      nominatorId: "agent-founder-1",
      session_id: null,
      status: "approved",
      founderApprovals: JSON.stringify(["agent-founder-1", "agent-founder-2", "agent-founder-3"]),
      approvalsRequired: 3,
      approvedAt: now,
      appointedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const legacyProposalId = randomUUID();
    await db.insert(governanceProposals).values({
      id: legacyProposalId,
      scope: "candidate-appointment",
      title: `Appoint ${legacyAgentId} to seat 2`,
      description: `Founder approval for appointing ${legacyAgentId} to Council seat 2`,
      status: "approved",
      requiredApprovals: 3,
      voterType: "permanent-founder",
      proposerId: "agent-founder-1",
      targetSeat: 2,
      targetMemberId: null,
      decidedAt: now,
      createdAt: now,
    });

    await db
      .update(candidatesTable)
      .set({ appointment_proposal_id: legacyProposalId })
      .where(eq(candidatesTable.id, legacyCandidateId))
      .run();

    for (let i = 1; i <= 3; i++) {
      await db.insert(governanceVotes).values({
        id: randomUUID(),
        proposalId: legacyProposalId,
        voterType: "council_member",
        voterId: `agent-founder-${i}`,
        vote: "yes",
        rationale: null,
        createdAt: now,
      });
    }

    const result = await governanceService.appointCandidate(
      legacyCandidateId,
      2,
      "agent-founder-1",
      legacyProposalId,
    );

    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/permanent founder|permanent-founder seat/i);

    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, legacyProposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, legacyProposalId)).run();
    await db.delete(candidatesTable).where(eq(candidatesTable.id, legacyCandidateId)).run();
  });

  it("rejects appointCandidate for seat 3 even with fully valid candidate/proposal/votes", async () => {
    const legacyCandidateId = randomUUID();
    const legacyAgentId = "agent-legacy-seat3";
    const now = new Date();

    await db.insert(candidatesTable).values({
      id: legacyCandidateId,
      agentId: legacyAgentId,
      proposedSeat: 3,
      proposedRole: "permanent-founder",
      nominatorId: "agent-founder-1",
      session_id: null,
      status: "approved",
      founderApprovals: JSON.stringify(["agent-founder-1", "agent-founder-2", "agent-founder-3"]),
      approvalsRequired: 3,
      approvedAt: now,
      appointedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const legacyProposalId = randomUUID();
    await db.insert(governanceProposals).values({
      id: legacyProposalId,
      scope: "candidate-appointment",
      title: `Appoint ${legacyAgentId} to seat 3`,
      description: `Founder approval for appointing ${legacyAgentId} to Council seat 3`,
      status: "approved",
      requiredApprovals: 3,
      voterType: "permanent-founder",
      proposerId: "agent-founder-1",
      targetSeat: 3,
      targetMemberId: null,
      decidedAt: now,
      createdAt: now,
    });

    await db
      .update(candidatesTable)
      .set({ appointment_proposal_id: legacyProposalId })
      .where(eq(candidatesTable.id, legacyCandidateId))
      .run();

    for (let i = 1; i <= 3; i++) {
      await db.insert(governanceVotes).values({
        id: randomUUID(),
        proposalId: legacyProposalId,
        voterType: "council_member",
        voterId: `agent-founder-${i}`,
        vote: "yes",
        rationale: null,
        createdAt: now,
      });
    }

    const result = await governanceService.appointCandidate(
      legacyCandidateId,
      3,
      "agent-founder-1",
      legacyProposalId,
    );

    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/permanent founder|permanent-founder seat/i);

    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, legacyProposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, legacyProposalId)).run();
    await db.delete(candidatesTable).where(eq(candidatesTable.id, legacyCandidateId)).run();
  });

  it("rejects appointCandidate for seat 4 even with fully valid candidate/proposal/votes", async () => {
    const legacyCandidateId = randomUUID();
    const legacyAgentId = "agent-legacy-seat4";
    const now = new Date();

    await db.insert(candidatesTable).values({
      id: legacyCandidateId,
      agentId: legacyAgentId,
      proposedSeat: 4,
      proposedRole: "permanent-founder",
      nominatorId: "agent-founder-1",
      session_id: null,
      status: "approved",
      founderApprovals: JSON.stringify(["agent-founder-1", "agent-founder-2", "agent-founder-3"]),
      approvalsRequired: 3,
      approvedAt: now,
      appointedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const legacyProposalId = randomUUID();
    await db.insert(governanceProposals).values({
      id: legacyProposalId,
      scope: "candidate-appointment",
      title: `Appoint ${legacyAgentId} to seat 4`,
      description: `Founder approval for appointing ${legacyAgentId} to Council seat 4`,
      status: "approved",
      requiredApprovals: 3,
      voterType: "permanent-founder",
      proposerId: "agent-founder-1",
      targetSeat: 4,
      targetMemberId: null,
      decidedAt: now,
      createdAt: now,
    });

    await db
      .update(candidatesTable)
      .set({ appointment_proposal_id: legacyProposalId })
      .where(eq(candidatesTable.id, legacyCandidateId))
      .run();

    for (let i = 1; i <= 3; i++) {
      await db.insert(governanceVotes).values({
        id: randomUUID(),
        proposalId: legacyProposalId,
        voterType: "council_member",
        voterId: `agent-founder-${i}`,
        vote: "yes",
        rationale: null,
        createdAt: now,
      });
    }

    const result = await governanceService.appointCandidate(
      legacyCandidateId,
      4,
      "agent-founder-1",
      legacyProposalId,
    );

    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/permanent founder|permanent-founder seat/i);

    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, legacyProposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, legacyProposalId)).run();
    await db.delete(candidatesTable).where(eq(candidatesTable.id, legacyCandidateId)).run();
  });
});
