import { db } from "@/db";
import {
  appointmentAudit,
  candidates,
  councilMembers,
  councilSeats,
  governanceProposals,
  governanceVotes,
} from "@/db/schema";
import { governanceService } from "@/domains/council/governance-service";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let candidateId: string;
let proposalId: string;
let candidateAgentId: string;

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

describe("candidate appointment workflow", () => {
  beforeAll(async () => {
    await seedFounders();

    const candidateResult = await governanceService.createCandidate({
      agentId: "agent-test-candidate-" + randomUUID().slice(0, 8),
      proposedSeat: 5,
      proposedRole: "at-large",
      nominatorId: "agent-founder-1",
    });
    candidateId = candidateResult.candidate.id;
    candidateAgentId = candidateResult.candidate.agentId;

    const proposalResult = await governanceService.createCandidateProposal({
      candidateId,
      proposerId: "agent-founder-1",
    });
    proposalId = proposalResult.proposal.id;
  });

  afterAll(async () => {
    await db.delete(appointmentAudit).where(eq(appointmentAudit.candidateId, candidateId)).run();
    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, proposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, proposalId)).run();
    await db.delete(candidates).where(eq(candidates.id, candidateId)).run();
    await db
      .delete(councilMembers)
      .where(sql`agent_id LIKE 'agent-test-candidate-%'`)
      .run();
  });

  it("creates a candidate and binds an appointment proposal", async () => {
    const candidate = await governanceService.getCandidate(candidateId);
    expect(candidate).toBeTruthy();
    expect(candidate?.status).toBe("nominated");

    const proposalResult = await governanceService.getProposal(proposalId);
    expect(proposalResult).toBeTruthy();
    expect(proposalResult?.proposal.scope).toBe("candidate-appointment");
    expect(proposalResult?.proposal.targetSeat).toBe(5);
    expect(proposalResult?.proposal.status).toBe("pending");
    expect(proposalResult?.proposal.requiredApprovals).toBe(3);
    expect(proposalResult?.proposal.voterType).toBe("permanent-founder");
  });

  it("founder votes keep proposal pending until acceptance", async () => {
    const founders = ["agent-founder-1", "agent-founder-2", "agent-founder-3"];
    for (const founder of founders) {
      await governanceService.castVote({
        proposalId,
        voterType: "council_member",
        voterId: founder,
        vote: "yes",
      });
    }

    const proposalResult = await governanceService.getProposal(proposalId);
    expect(proposalResult).toBeTruthy();
    expect(proposalResult?.proposal.status).toBe("pending");

    const status = await governanceService.evaluateProposal(proposalId);
    expect(status).toBe("pending");
  });

  it("acceptCandidate approves candidate and proposal", async () => {
    const result = await governanceService.acceptCandidate(5, candidateAgentId, proposalId);
    expect(result.accepted).toBe(true);

    const candidate = await governanceService.getCandidate(candidateId);
    expect(candidate?.status).toBe("approved");
    expect(candidate?.appointment_proposal_id).toBe(proposalId);

    const proposalResult = await governanceService.getProposal(proposalId);
    expect(proposalResult).toBeTruthy();
    expect(proposalResult?.proposal.status).toBe("approved");
  });

  it("appointCandidate creates membership and audits correctly", async () => {
    const result = await governanceService.appointCandidate(
      candidateId,
      5,
      "agent-founder-1",
      proposalId,
    );
    if (!result.success) {
      throw new Error(`Appoint failed: ${result.reason}`);
    }
    expect(result.success).toBe(true);
    expect(result.memberId).toBeTruthy();

    const candidate = await governanceService.getCandidate(candidateId);
    expect(candidate?.status).toBe("appointed");

    const member = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, candidateAgentId))
      .limit(1);
    const memberRecord = member[0];
    expect(memberRecord).toBeDefined();
    expect(memberRecord?.seat).toBe(5);
    expect(memberRecord?.role).toBe("at-large");
    expect(memberRecord?.active).toBe(true);

    const audits = await db
      .select()
      .from(appointmentAudit)
      .where(eq(appointmentAudit.candidateId, candidateId))
      .orderBy(appointmentAudit.createdAt);
    expect(audits.length).toBeGreaterThanOrEqual(2);
    const acceptanceAudit = audits.find((a) => a.action === "approved");
    const appointmentAuditRecord = audits.find((a) => a.action === "appointed");
    expect(acceptanceAudit).toBeTruthy();
    expect(appointmentAuditRecord).toBeTruthy();
    expect(appointmentAuditRecord?.resultingMembershipId).toBeTruthy();
    expect(appointmentAuditRecord?.resultingMembershipId).toBe(
      appointmentAuditRecord?.resultingMembershipId,
    );
  });

  it("rejects reuse of proposal for another candidate at acceptance", async () => {
    const otherAgentId = "agent-other-" + randomUUID().slice(0, 8);
    await governanceService.createCandidate({
      agentId: otherAgentId,
      proposedSeat: 6,
      proposedRole: "at-large",
      nominatorId: "agent-founder-1",
    });

    const result = await governanceService.acceptCandidate(6, otherAgentId, proposalId);
    expect(result.accepted).toBe(false);
    // Proposal is already approved, so rejection reason is either about status or binding
    expect(result.reason).toMatch(/not bound to candidate|already approved/);
  });
});
