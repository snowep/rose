import { db } from "@/db";
import {
  appointmentAudit,
  candidates,
  councilMembers,
  councilSeats,
  governanceProposals,
  governanceVotes,
  type NewCouncilMember,
} from "@/db/schema";
import { governanceService } from "@/domains/council/governance-service";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

function uuid(): string {
  return randomUUID() as string;
}

const FOUNDERS = ["agent-founder-1", "agent-founder-2", "agent-founder-3", "agent-founder-4"];

async function seedFounders(): Promise<void> {
  // council_members.seat references council_seats.seat: seats must exist first.
  for (let seat = 1; seat <= 11; seat++) {
    await db
      .insert(councilSeats)
      .values({
        seat,
        isPermanent: seat <= 4,
        role: seat <= 4 ? ("permanent-founder" as const) : ("at-large" as const),
      })
      .onConflictDoNothing()
      .run();
  }
  for (let seat = 1; seat <= 4; seat++) {
    await db
      .insert(councilMembers)
      .values({
        id: uuid(),
        seat,
        role: "permanent-founder",
        agentId: FOUNDERS[seat - 1],
        termStart: new Date(),
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as NewCouncilMember)
      .onConflictDoNothing()
      .run();
  }
}

async function cleanup(): Promise<void> {
  await db.run(sql`DROP TRIGGER IF EXISTS fail_candidate_binding`);
  await db.run(sql`DROP TRIGGER IF EXISTS fail_appointment_audit`);
  await db.delete(governanceVotes).run();
  await db.delete(governanceProposals).run();
  await db.delete(appointmentAudit).run();
  await db.delete(candidates).run();
  await db.delete(councilMembers).run();
}

describe("governance transactional integrity", () => {
  beforeEach(async () => {
    await cleanup();
    await seedFounders();
  });

  it("GOV-01 rolls back proposal and candidate updates when acceptance audit fails", async () => {
    const { candidate } = await governanceService.createCandidate({
      agentId: "agent-accept-rollback",
      proposedSeat: 5,
      proposedRole: "at-large",
      nominatorId: FOUNDERS[0]!,
    });
    const { proposal } = await governanceService.createCandidateProposal({
      candidateId: candidate.id,
      proposerId: FOUNDERS[0]!,
    });
    for (const founder of FOUNDERS.slice(0, 3)) {
      await governanceService.castVote({
        proposalId: proposal.id,
        voterType: "council_member",
        voterId: founder,
        vote: "yes",
      });
    }

    await db.run(sql`
      CREATE TRIGGER fail_appointment_audit
      BEFORE INSERT ON appointment_audit
      WHEN NEW.action = 'approved'
      BEGIN
        SELECT RAISE(ABORT, 'forced acceptance audit failure');
      END
    `);

    await expect(
      governanceService.acceptCandidate(5, candidate.agentId, proposal.id),
    ).rejects.toThrow(/forced acceptance audit failure/i);

    const persistedProposal = await governanceService.getProposal(proposal.id);
    const persistedCandidate = await governanceService.getCandidate(candidate.id);
    const approvedAudits = await db
      .select()
      .from(appointmentAudit)
      .where(eq(appointmentAudit.action, "approved"));

    expect(persistedProposal?.proposal.status).toBe("pending");
    expect(persistedCandidate?.status).toBe("under_evaluation");
    expect(approvedAudits).toHaveLength(0);
  });

  it("GOV-02 rolls back proposal insert when candidate binding fails", async () => {
    const { candidate } = await governanceService.createCandidate({
      agentId: "agent-proposal-rollback",
      proposedSeat: 5,
      proposedRole: "at-large",
      nominatorId: FOUNDERS[0]!,
    });

    const triggerSql = `
      CREATE TRIGGER fail_candidate_binding
      BEFORE UPDATE OF appointment_proposal_id ON candidates
      WHEN OLD.id = '${candidate.id}'
      BEGIN
        SELECT RAISE(ABORT, 'forced candidate binding failure');
      END
    `;
    await db.run(sql.raw(triggerSql));

    await expect(
      governanceService.createCandidateProposal({
        candidateId: candidate.id,
        proposerId: FOUNDERS[0]!,
      }),
    ).rejects.toThrow(/forced candidate binding failure/i);

    const proposals = await db.select().from(governanceProposals);
    const persistedCandidate = await governanceService.getCandidate(candidate.id);
    expect(proposals).toHaveLength(0);
    expect(persistedCandidate?.appointment_proposal_id).toBeNull();
  });

  it("GOV-03 rolls back candidate creation when nomination audit fails", async () => {
    await db.run(sql`
      CREATE TRIGGER fail_appointment_audit
      BEFORE INSERT ON appointment_audit
      WHEN NEW.action = 'nominated'
      BEGIN
        SELECT RAISE(ABORT, 'forced nomination audit failure');
      END
    `);

    await expect(
      governanceService.createCandidate({
        agentId: "agent-nomination-rollback",
        proposedSeat: 5,
        proposedRole: "at-large",
        nominatorId: FOUNDERS[0]!,
      }),
    ).rejects.toThrow(/forced nomination audit failure/i);

    const persistedCandidates = await db
      .select()
      .from(candidates)
      .where(eq(candidates.agentId, "agent-nomination-rollback"));
    expect(persistedCandidates).toHaveLength(0);
  });

  it("GOV-05 rejects a nominator who is not an active permanent founder", async () => {
    await expect(
      governanceService.createCandidate({
        agentId: "agent-invalid-nominator",
        proposedSeat: 5,
        proposedRole: "at-large",
        nominatorId: "agent-not-a-founder",
      }),
    ).rejects.toThrow(/not an active permanent founder/i);

    const persistedCandidates = await db
      .select()
      .from(candidates)
      .where(eq(candidates.agentId, "agent-invalid-nominator"));
    expect(persistedCandidates).toHaveLength(0);
  });
});
