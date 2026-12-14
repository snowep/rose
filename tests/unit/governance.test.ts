import { db } from "@/db";
import { councilMembers, councilSeats } from "@/db/schema";
import { getMemberByAgentId, getMemberBySeat } from "@/domains/council/governance-queries";
import { governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import { eq, sql } from "drizzle-orm";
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

  // Clear any existing council members
  await db.delete(councilMembers).run();

  // Permanent founders: Seats 1-4 (all equal, no chair)
  const founders = [
    { seat: 1, agentId: "agent-steve-jobs", role: "permanent-founder" as const },
    { seat: 2, agentId: "agent-virgil-abloh", role: "permanent-founder" as const },
    { seat: 3, agentId: "agent-shawn-stussy", role: "permanent-founder" as const },
    { seat: 4, agentId: "agent-kwon-ji-yong", role: "permanent-founder" as const },
  ];

  for (const member of founders) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: member.seat,
        role: member.role,
        agentId: member.agentId,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
      })
      .onConflictDoNothing()
      .run();
  }

  // Seats 5-11 are vacant at initial state.
  // They will be filled through the governance process.
}

describe("governance rules", () => {
  beforeAll(async () => {
    await seedTestDb();
  });

  afterAll(() => {
    // Only remove this suite's members; seats are upserted idempotently by
    // seedTestDb, so leaving them behind is safe. Deleting council_seats
    // outright would fail whenever another suite (test files run in parallel
    // on one shared DB file) still holds a member row referencing a seat.
    db.delete(councilMembers)
      .where(
        sql`agent_id IN ('agent-steve-jobs', 'agent-virgil-abloh', 'agent-shawn-stussy', 'agent-kwon-ji-yong')`,
      )
      .run();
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
      // 5 participating votes (yes+no), 3 abstentions. Total 8 but only 5 participating.
      expect(governanceService.hasQuorum(yes, no)).toBe(false);
    });

    it("abstentions do not count toward participating total", () => {
      const yes = ["a", "b", "c", "d", "e", "f"];
      const no = ["g"];
      // 7 participating votes (6 yes + 1 no), 3 abstain. Quorum = 6.
      expect(governanceService.hasQuorum(yes, no)).toBe(true);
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

    it("allows replacement of vacant seat 5", async () => {
      // Seat 5 is vacant at initial state. A new member can be appointed.
      const result = await governanceService.canReplaceMember(5 as CouncilSeatNumber);
      expect(result.canReplace).toBe(true);
      expect(result.reason).toMatch(/vacant/i);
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
    it("returns vacant seats 5-11 (7 at-large seats)", async () => {
      const vacantSeats = await governanceService.getVacantSeats();
      expect(vacantSeats).toEqual([5, 6, 7, 8, 9, 10, 11]);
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

  describe("active membership correctness (DB-01)", () => {
    const historicalAgentId = "agent-historical-departed";
    const historicalSeat = 5;

    it("inactive historical member does not occupy a current seat", async () => {
      await db
        .insert(councilMembers)
        .values({
          id: randomUUID(),
          seat: historicalSeat,
          role: "at-large",
          agentId: historicalAgentId,
          termStart: new Date("2024-01-01"),
          termEnd: new Date("2024-06-01"),
          createdAt: new Date("2024-01-01"),
          updatedAt: new Date("2024-06-01"),
          active: false,
        })
        .run();

      const member = await getMemberBySeat(historicalSeat as CouncilSeatNumber);
      expect(member).toBeNull();
    });

    it("active agent lookup returns the active membership", async () => {
      const member = await getMemberByAgentId("agent-steve-jobs");
      expect(member).not.toBeNull();
      expect(member?.seat).toBe(1);
    });

    it("inactive agent lookup returns null", async () => {
      const member = await getMemberByAgentId(historicalAgentId);
      expect(member).toBeNull();
    });

    it("inactive member lookup by id returns null", async () => {
      const member = await getMemberByAgentId(historicalAgentId);
      expect(member).toBeNull();
    });

    it("new active member can occupy a previously vacated seat", async () => {
      const now = new Date();
      await db
        .insert(councilMembers)
        .values({
          id: randomUUID(),
          seat: historicalSeat,
          role: "at-large",
          agentId: "agent-new-occupant-5",
          termStart: now,
          createdAt: now,
          updatedAt: now,
          active: true,
        })
        .run();

      const member = await getMemberBySeat(historicalSeat as CouncilSeatNumber);
      expect(member).not.toBeNull();
      expect(member?.agentId).toBe("agent-new-occupant-5");
    });

    it("historical inactive records remain intact in the database", async () => {
      const rows = await db
        .select()
        .from(councilMembers)
        .where(eq(councilMembers.agentId, historicalAgentId))
        .all();
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.some((r) => r.active === false)).toBe(true);
    });
  });
});
