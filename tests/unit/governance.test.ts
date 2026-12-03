import { governanceService } from "@/domains/council/governance-service";
import type { CouncilSeatNumber } from "@/domains/council/types";
import { PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import { describe, expect, it } from "vitest";

describe("governance rules", () => {
  describe("quorum", () => {
    it("requires 7 participating votes for quorum", () => {
      const yes = ["a", "b", "c", "d", "e", "f", "g"];
      const no = ["h"];
      expect(governanceService.hasQuorum(yes, no)).toBe(true);
    });

    it("fails quorum with fewer than 7 participating votes", () => {
      const yes = ["a", "b", "c", "d", "e", "f"];
      const no: string[] = [];
      expect(governanceService.hasQuorum(yes, no)).toBe(false);
    });

    it("does not count abstentions toward quorum", () => {
      const yes = ["a", "b", "c"];
      const no = ["d", "e", "f"];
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
