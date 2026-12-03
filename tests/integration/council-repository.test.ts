import { InMemoryCouncilRepository } from "@/domains/council/repository";
import type { CouncilMember, CouncilSeatNumber } from "@/domains/council/types";
import { beforeAll, describe, expect, it } from "vitest";

describe("InMemoryCouncilRepository", () => {
  let repo: InMemoryCouncilRepository;

  beforeAll(() => {
    repo = new InMemoryCouncilRepository();
  });

  describe("members", () => {
    it("returns default members for seats 1-7", async () => {
      const members = await repo.getMembers();
      expect(members.length).toBe(7);
      const seats = members.map((m) => m.seat).sort((a, b) => a - b);
      expect(seats).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it("seats 8-11 are vacant", async () => {
      const members = await repo.getMembers();
      const seats = new Set(members.map((m) => m.seat));
      expect(seats.has(8)).toBe(false);
      expect(seats.has(9)).toBe(false);
      expect(seats.has(10)).toBe(false);
      expect(seats.has(11)).toBe(false);
    });

    it("seat 1 is the chair", async () => {
      const chair = await repo.getMemberBySeat(1 as CouncilSeatNumber);
      expect(chair?.role).toBe("chair");
      expect(chair?.agentId).toBe("agent-council-chair");
    });

    it("seats 2-4 are permanent founder at-large members", async () => {
      const s2 = await repo.getMemberBySeat(2 as CouncilSeatNumber);
      const s3 = await repo.getMemberBySeat(3 as CouncilSeatNumber);
      const s4 = await repo.getMemberBySeat(4 as CouncilSeatNumber);
      expect(s2?.agentId).toBe("agent-virgil-abloh");
      expect(s3?.agentId).toBe("agent-shawn-stussy");
      expect(s4?.agentId).toBe("agent-kwon-ji-yong");
      for (const m of [s2, s3, s4]) {
        expect(m?.role).toBe("at-large");
      }
    });

    it("returns null for vacant seat", async () => {
      const vacant = await repo.getMemberBySeat(8 as CouncilSeatNumber);
      expect(vacant).toBeNull();
    });

    it("finds member by id", async () => {
      const member = await repo.getMemberById("cm-chair");
      expect(member?.seat).toBe(1);
    });

    it("upserts a new member into a vacant seat", async () => {
      const newMember: CouncilMember = {
        id: "cm-test-8",
        seat: 8,
        role: "at-large",
        agentId: "agent-test-8",
        termStart: new Date(),
      };
      await repo.upsertMember(newMember);
      const fetched = await repo.getMemberBySeat(8 as CouncilSeatNumber);
      expect(fetched?.agentId).toBe("agent-test-8");
      // cleanup
      await repo.removeMember(8 as CouncilSeatNumber);
      const afterRemove = await repo.getMemberBySeat(8 as CouncilSeatNumber);
      expect(afterRemove).toBeNull();
    });

    it("cannot have two members on the same seat after upsert", async () => {
      const members = await repo.getMembers();
      const seats = members.map((m) => m.seat);
      expect(new Set(seats).size).toBe(seats.length);
    });
  });

  describe("sessions", () => {
    it("starts with no sessions", async () => {
      const sessions = await repo.getSessions();
      expect(sessions).toEqual([]);
    });

    it("upserts and retrieves a session", async () => {
      const session = {
        id: "sess-1",
        convenedBy: "principal" as const,
        convenedAt: new Date(),
        status: "active" as const,
        agenda: [],
        quorum: 7,
        decisions: [],
      };
      await repo.upsertSession(session);
      const fetched = await repo.getSessionById("sess-1");
      expect(fetched?.status).toBe("active");
      expect(fetched?.quorum).toBe(7);
    });
  });

  describe("decisions", () => {
    it("upserts and retrieves a decision", async () => {
      const decision = {
        id: "dec-1",
        sessionId: "sess-1",
        proposalId: "prop-1",
        motion: "Test motion",
        proposerId: "cm-chair",
        vote: {
          yes: ["a", "b", "c", "d", "e", "f", "g"],
          no: [],
          abstain: [],
          absent: [],
          quorumMet: true,
        },
        outcome: "passed" as const,
        dissentingOpinions: [],
        createdAt: new Date(),
      };
      await repo.upsertDecision(decision);
      const fetched = await repo.getDecisionById("dec-1");
      expect(fetched?.motion).toBe("Test motion");
      expect(fetched?.outcome).toBe("passed");
      expect(fetched?.vote.quorumMet).toBe(true);
    });
  });
});
