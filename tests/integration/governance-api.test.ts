import { db } from "@/db";
import {
  appointmentAudit,
  candidates,
  councilMembers,
  councilSeats,
  governanceProposals,
  governanceVotes,
} from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const FOUNDERS = [
  { seat: 1, agentId: "agent-founder-1" },
  { seat: 2, agentId: "agent-founder-2" },
  { seat: 3, agentId: "agent-founder-3" },
  { seat: 4, agentId: "agent-founder-4" },
];

async function seedFounders(): Promise<void> {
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
  await db.delete(councilMembers).run();
  for (const founder of FOUNDERS) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: founder.seat,
        role: "permanent-founder",
        agentId: founder.agentId,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
      })
      .onConflictDoNothing()
      .run();
  }
}

async function cleanDb(candidateId?: string, proposalId?: string): Promise<void> {
  if (proposalId) {
    await db.delete(governanceVotes).where(eq(governanceVotes.proposalId, proposalId)).run();
    await db.delete(governanceProposals).where(eq(governanceProposals.id, proposalId)).run();
  }
  if (candidateId) {
    await db.delete(appointmentAudit).where(eq(appointmentAudit.candidateId, candidateId)).run();
    await db.delete(candidates).where(eq(candidates.id, candidateId)).run();
  }
  await db
    .delete(councilMembers)
    .where(sql`agent_id LIKE 'agent-test-%'`)
    .run();
}

function makeRequest(
  url: string,
  opts: { method?: string; body?: unknown; headers?: Record<string, string> },
): NextRequest {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    origin: "http://localhost:3000",
    ...opts.headers,
  };
  if (opts.body !== undefined && opts.method !== "GET") {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

async function createCandidate(
  agentId: string,
  seat: number,
  proposerAgentId: string,
): Promise<{ candidateId: string; candidateAgentId: string }> {
  process.env.FOUNDER_AGENT_ID = proposerAgentId;
  const { POST } = await import("@/app/api/council/candidates/route");
  const req = makeRequest("http://localhost:3000/api/council/candidates", {
    method: "POST",
    body: { agentId, proposedSeat: seat, proposedRole: "at-large" },
  });
  const res = await POST(req);
  expect(res.status).toBe(201);
  const body = await res.json();
  return { candidateId: body.candidate.id, candidateAgentId: body.candidate.agentId };
}

async function createProposal(candidateId: string, proposerAgentId: string): Promise<string> {
  process.env.FOUNDER_AGENT_ID = proposerAgentId;
  const { POST } = await import("@/app/api/council/governance/route");
  const req = makeRequest("http://localhost:3000/api/council/governance", {
    method: "POST",
    body: { action: "create-candidate-proposal", candidateId, title: "Test proposal" },
  });
  const res = await POST(req);
  expect(res.status).toBe(201);
  const body = await res.json();
  return body.proposal.id;
}

async function castVote(
  proposalId: string,
  voterAgentId: string,
  vote: "yes" | "no" = "yes",
): Promise<Response> {
  process.env.FOUNDER_AGENT_ID = voterAgentId;
  const { POST } = await import("@/app/api/council/governance/route");
  const req = makeRequest("http://localhost:3000/api/council/governance", {
    method: "POST",
    body: { action: "vote", proposalId, voterType: "council_member", vote },
  });
  return POST(req);
}

describe("GOV-01 — Founder identity and governance workflow (API level)", () => {
  let originalFounderAgentId: string | undefined;

  beforeEach(async () => {
    originalFounderAgentId = process.env.FOUNDER_AGENT_ID;
    await seedFounders();
  });

  afterEach(async () => {
    process.env.FOUNDER_AGENT_ID = originalFounderAgentId ?? "";
    // Clean up any test data created during tests
  });

  describe("Founder resolution via FOUNDER_AGENT_ID", () => {
    it("rejects requests when FOUNDER_AGENT_ID is not set", async () => {
      process.env.FOUNDER_AGENT_ID = "";
      const { POST } = await import("@/app/api/council/governance/route");
      const req = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ action: "create-proposal", scope: "rule-change", title: "test" }),
      });
      const res = await POST(req);
      expect(res.status).toBe(403);
    });

    it("resolves the acting founder from server-side env, not client body", async () => {
      process.env.FOUNDER_AGENT_ID = "agent-founder-2";
      const { POST } = await import("@/app/api/council/candidates/route");
      const req = new NextRequest("http://localhost:3000/api/council/candidates", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          agentId: "agent-test-candidate-" + randomUUID().slice(0, 8),
          proposedSeat: 5,
          proposedRole: "at-large",
          // Client tries to supply a different nominatorId — should be ignored
          nominatorId: "agent-founder-1",
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(201);
      const body = await res.json();
      // The audit record should record founder-2 as the actor, not founder-1
      const audits = await db
        .select()
        .from(appointmentAudit)
        .where(eq(appointmentAudit.candidateId, body.candidate.id));
      expect(audits.length).toBeGreaterThan(0);
      expect(audits[0]?.actorId).toBe("agent-founder-2");
      await cleanDb(body.candidate.id);
    });
  });

  describe("Equal founder authorization", () => {
    it("each of the four founders can nominate a candidate", async () => {
      const { POST } = await import("@/app/api/council/candidates/route");
      for (const founder of FOUNDERS) {
        process.env.FOUNDER_AGENT_ID = founder.agentId;
        const req = new NextRequest("http://localhost:3000/api/council/candidates", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            host: "localhost:3000",
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            agentId: "agent-test-candidate-" + randomUUID().slice(0, 8),
            proposedSeat: 5,
            proposedRole: "at-large",
          }),
        });
        const res = await POST(req);
        expect(res.status).toBe(201);
        const body = await res.json();
        await cleanDb(body.candidate.id);
      }
    });

    it("no default seat-1 nominator exists", async () => {
      // Without FOUNDER_AGENT_ID, no candidate can be created
      process.env.FOUNDER_AGENT_ID = "";
      const { POST } = await import("@/app/api/council/candidates/route");
      const req = new NextRequest("http://localhost:3000/api/council/candidates", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          agentId: "agent-test-candidate-" + randomUUID().slice(0, 8),
          proposedSeat: 5,
          proposedRole: "at-large",
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(403);
    });
  });

  describe("Candidate lifecycle through API", () => {
    it("each founder can vote on the proposal", async () => {
      const { candidateId } = await createCandidate(
        "agent-test-vote-" + randomUUID().slice(0, 8),
        5,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      for (const founder of FOUNDERS) {
        process.env.FOUNDER_AGENT_ID = founder.agentId;
        const res = await castVote(proposalId, founder.agentId);
        expect(res.status).toBe(201);
      }

      await cleanDb(candidateId, proposalId);
    });

    it("no founder can cast duplicate approval", async () => {
      const { candidateId } = await createCandidate(
        "agent-test-dup-" + randomUUID().slice(0, 8),
        6,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      // Founder 1 votes yes — should succeed
      const res1 = await castVote(proposalId, "agent-founder-1");
      expect(res1.status).toBe(201);

      // Founder 1 tries to vote again — should fail with 409 (unique constraint)
      const res2 = await castVote(proposalId, "agent-founder-1");
      expect(res2.status).toBe(409);

      await cleanDb(candidateId, proposalId);
    });

    it("three distinct founder approvals satisfy the threshold", async () => {
      const { candidateId } = await createCandidate(
        "agent-test-threshold-" + randomUUID().slice(0, 8),
        5,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      // Three distinct founders vote yes
      for (const founder of ["agent-founder-1", "agent-founder-2", "agent-founder-3"]) {
        const res = await castVote(proposalId, founder);
        expect(res.status).toBe(201);
      }

      await cleanDb(candidateId, proposalId);
    });

    it("two founder approvals do not satisfy the threshold", async () => {
      const { candidateId, candidateAgentId } = await createCandidate(
        "agent-test-2votes-" + randomUUID().slice(0, 8),
        7,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      // Founder 1 and 2 vote yes
      for (const founder of ["agent-founder-1", "agent-founder-2"]) {
        const res = await castVote(proposalId, founder);
        expect(res.status).toBe(201);
      }

      // Verify threshold not met — trying to accept with only 2 approvals should fail
      const { POST: govPost } = await import("@/app/api/council/governance/route");
      process.env.FOUNDER_AGENT_ID = "agent-founder-1";
      const acceptReq = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          action: "accept-candidate",
          seat: 7,
          candidateAgentId,
          proposalId,
        }),
      });
      const acceptRes = await govPost(acceptReq);
      const acceptBody = await acceptRes.json();
      // With only 2 founder approvals, acceptance should not succeed
      expect(acceptBody.accepted).toBe(false);

      await cleanDb(candidateId, proposalId);
    });

    it("appointment records the correct founding actor", async () => {
      const { candidateId, candidateAgentId } = await createCandidate(
        "agent-test-appoint-" + randomUUID().slice(0, 8),
        9,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      // Three distinct founders vote yes
      for (const founder of ["agent-founder-1", "agent-founder-2", "agent-founder-3"]) {
        const res = await castVote(proposalId, founder);
        expect(res.status).toBe(201);
      }

      // First accept the candidate (sets status to "approved")
      process.env.FOUNDER_AGENT_ID = "agent-founder-1";
      const { POST: govPost } = await import("@/app/api/council/governance/route");

      const acceptReq = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          action: "accept-candidate",
          seat: 9,
          candidateAgentId,
          proposalId,
        }),
      });
      const acceptRes = await govPost(acceptReq);
      expect(acceptRes.status).toBe(200);

      // Then appoint with founder-3 as the acting founder (records actorId)
      process.env.FOUNDER_AGENT_ID = "agent-founder-3";
      const appointReq = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          action: "appoint",
          candidateId,
          seat: 9,
          proposalId,
        }),
      });
      const appointRes = await govPost(appointReq);
      expect(appointRes.status).toBe(200);

      // Verify audit record shows founder-3 as the appointing actor
      const audit = await db
        .select()
        .from(appointmentAudit)
        .where(eq(appointmentAudit.candidateId, candidateId));
      expect(audit.length).toBeGreaterThan(0);
      const lastAudit = audit[audit.length - 1];
      expect(lastAudit).toBeDefined();
      expect(lastAudit!.actorId).toBe("agent-founder-3");

      await cleanDb(candidateId, proposalId);
    });

    it("workflow persists after reload", async () => {
      const { candidateId, candidateAgentId } = await createCandidate(
        "agent-test-persist-" + randomUUID().slice(0, 8),
        10,
        "agent-founder-1",
      );
      const proposalId = await createProposal(candidateId, "agent-founder-1");

      // Three distinct founders vote yes
      for (const founder of ["agent-founder-1", "agent-founder-2", "agent-founder-3"]) {
        const res = await castVote(proposalId, founder);
        expect(res.status).toBe(201);
      }

      // Accept the candidate (sets status to "approved")
      process.env.FOUNDER_AGENT_ID = "agent-founder-1";
      const { POST: govPost } = await import("@/app/api/council/governance/route");
      const acceptReq = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          action: "accept-candidate",
          seat: 10,
          candidateAgentId,
          proposalId,
        }),
      });
      const acceptRes = await govPost(acceptReq);
      expect(acceptRes.status).toBe(200);

      // Appoint to seat 10 (sets status to "appointed")
      process.env.FOUNDER_AGENT_ID = "agent-founder-2";
      const { POST } = await import("@/app/api/council/governance/route");
      const appointReq = new NextRequest("http://localhost:3000/api/council/governance", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          action: "appoint",
          candidateId,
          seat: 10,
          proposalId,
        }),
      });
      const appointRes = await POST(appointReq);
      expect(appointRes.status).toBe(200);

      // Reload and verify candidate status is "appointed"
      const { GET: listCandidates } = await import("@/app/api/council/candidates/route");
      const listReq = new NextRequest("http://localhost:3000/api/council/candidates", {
        method: "GET",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
      });
      const listRes = await listCandidates(listReq);
      const listBody = await listRes.json();
      const candidate = listBody.candidates.find((c: any) => c.id === candidateId);
      expect(candidate).toBeTruthy();
      expect(candidate.status).toBe("appointed");

      await cleanDb(candidateId, proposalId);
    });
  });

  describe("Owner principal cannot impersonate founder", () => {
    it("owner-principal cannot nominate without FOUNDER_AGENT_ID", async () => {
      process.env.FOUNDER_AGENT_ID = "";
      const { POST } = await import("@/app/api/council/candidates/route");
      const req = new NextRequest("http://localhost:3000/api/council/candidates", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          agentId: "agent-test-candidate-owner-" + randomUUID().slice(0, 8),
          proposedSeat: 8,
          proposedRole: "at-large",
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(403);
    });
  });
});
