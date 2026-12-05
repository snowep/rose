import { db } from "@/db";
import { councilMembers, councilSeats } from "@/db/schema";
import { governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Seed test database with council seats and members before tests run.
// Uses upsert (ON CONFLICT) for idempotency when tests run in parallel.
async function seedTestDb(): Promise<void> {
  // Create seats with upsert to handle parallel test runners
  for (let i = 1; i <= 11; i++) {
    const isPermanent = i <= 4;
    const role = i <= 4 ? "permanent-founder" : "at-large";
    const now = new Date();
    db.insert(councilSeats)
      .values({
        seat: i,
        isPermanent,
        role,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
  }

  // Permanent founders: Seats 1-4 (all equal, no chair)
  const founders = [
    { seat: 1, agentId: "agent-steve-jobs", role: "permanent-founder" as const },
    { seat: 2, agentId: "agent-virgil-abloh", role: "permanent-founder" as const },
    { seat: 3, agentId: "agent-shawn-stussy", role: "permanent-founder" as const },
    { seat: 4, agentId: "agent-kwon-ji-yong", role: "permanent-founder" as const },
  ];

  for (const member of founders) {
    db.insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: member.seat,
        role: member.role,
        agentId: member.agentId,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .run();
  }

  // Seats 5, 6, 7 - replaceable members
  const replaceable = [
    { seat: 5, agentId: "agent-atlarge-5" },
    { seat: 6, agentId: "agent-atlarge-6" },
    { seat: 7, agentId: "agent-atlarge-7" },
  ];

  for (const member of replaceable) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: member.seat,
        role: "at-large",
        agentId: member.agentId,
        termStart: new Date(),
        termEnd: new Date("2100-01-01"),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .run();
  }
}

describe("governance rules", () => {
  beforeAll(async () => {
    await seedTestDb();
  });

  afterAll(() => {
    db.delete(councilMembers).run();
    db.delete(councilSeats).run();
  });

  describe("quorum", () => {
    it("requires 6 participating votes for quorum", () => {
      const yes = ["a", "b", "c", "d", "e", "f"];
      const no = ["g"];
      expect(governanceService.hasQuorum(yes, no)).toBe(true);
    });

    it("fails quorum with fewer than 6 participating votes", () => {
      const yes = ["a", "b", "c", "d", "e"];
      const no: string[] = [];
      expect(governanceService.hasQuorum(yes, no)).toBe(false);
    });

    it("does not count abstentions toward quorum", () => {
      const yes = ["a", "b", "c"];
      const no = ["d", "e"];
      expect(governanceService.hasQuorum(yes, no)).toBe(false);
    });
  });

  describe("permanent founder protection", () => {
    it("seats 1-4 are permanent founder seats", () => {
      expect(PERMANENT_FOUNDER_SEATS).toEqual([1, 2, 3, 4]);
    });

    it("rejects replacement of permanent founder seat 2", async () => {
      const result = await governanceService.canReplaceMember(2 as CouncilSeatNumber);
      expect(result.canReplace).toBe(false);
      expect(result.reason).toMatch(/permanent founder/i);
    });

    it("rejects replacement of permanent founder seat 3", async () => {
      const result = await governanceService.canReplaceMember(3 as CouncilSeatNumber);
      expect(result.canReplace).toBe(false);
    });

    it("rejects replacement of permanent founder seat 4", async () => {
      const result = await governanceService.canReplaceMember(4 as CouncilSeatNumber);
      expect(result.canReplace).toBe(false);
    });
  });

  describe("seat replacement rules", () => {
    it("allows replacement of vacant seat 8", async () => {
      const result = await governanceService.canReplaceMember(8 as CouncilSeatNumber);
      expect(result.canReplace).toBe(true);
      expect(result.reason).toMatch(/vacant/i);
    });

    it("allows replacement of vacant seat 11", async () => {
      const result = await governanceService.canReplaceMember(11 as CouncilSeatNumber);
      expect(result.canReplace).toBe(true);
    });

    it("blocks replacement of replaceable seat 5 until 5 meetings attended", async () => {
      // Seat 5 is a replaceable at-large member. With the real five-meeting
      // rule enforced against persisted participation, a member with fewer
      // than 5 attended meetings cannot be replaced.
      const result = await governanceService.canReplaceMember(5 as CouncilSeatNumber);
      expect(result.canReplace).toBe(false);
      expect(result.reason).toMatch(/5 meetings/i);
    });
  });

  describe("required approvals", () => {
    it("requires principal approval for rule changes", async () => {
      const result = await governanceService.calculateRequiredApprovals("rule-change");
      expect(result.type).toBe("principal");
      expect(result.required).toBe(1);
    });

    it("requires principal approval for external integrations", async () => {
      const result = await governanceService.calculateRequiredApprovals("external-integration");
      expect(result.type).toBe("principal");
      expect(result.required).toBe(1);
    });

    it("requires principal approval for data export", async () => {
      const result = await governanceService.calculateRequiredApprovals("data-export");
      expect(result.type).toBe("principal");
      expect(result.required).toBe(1);
    });

    it("requires council majority for member removal", async () => {
      const result = await governanceService.calculateRequiredApprovals("member-removal");
      expect(result.type).toBe("council");
      expect(result.required).toBeGreaterThan(0);
    });
  });

  describe("vacant seats", () => {
    it("returns vacant seats 8, 9, 10, 11", async () => {
      const vacantSeats = await governanceService.getVacantSeats();
      expect(vacantSeats).toEqual([8, 9, 10, 11]);
    });
  });

  describe("governance rules catalog", () => {
    it("returns default rules", () => {
      const rules = governanceService.getDefaultRules();
      expect(rules.length).toBeGreaterThan(0);
      expect(rules[0]?.id).toBeTruthy();
      expect(rules[0]?.name).toBeTruthy();
      expect(rules[0]?.threshold).toBeGreaterThan(0);
    });

    it("includes council majority rule with 6 threshold", () => {
      const rules = governanceService.getDefaultRules();
      const councilRule = rules.find((r) => r.id === "rule-council-majority");
      expect(councilRule).toBeDefined();
      expect(councilRule?.threshold).toBe(6);
      expect(councilRule?.voterType).toBe("council");
    });
  });
});
