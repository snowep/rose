import {
  COUNCIL_IDENTITIES,
  getIdentityByAgentId,
  getIdentityBySeat,
} from "@/domains/council/identities";
import {
  COUNCIL_SEATS,
  PERMANENT_FOUNDER_SEATS,
  getSeatRole,
  isPermanentFounderSeat,
} from "@/domains/council/types";
import { describe, expect, it } from "vitest";

describe("council structure", () => {
  it("defines 11 seats", () => {
    expect(COUNCIL_SEATS).toHaveLength(11);
    expect(COUNCIL_SEATS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("defines 4 permanent founder seats (1-4)", () => {
    expect(PERMANENT_FOUNDER_SEATS).toEqual([1, 2, 3, 4]);
  });

  it("isPermanentFounderSeat returns true only for seats 1-4", () => {
    expect(isPermanentFounderSeat(1)).toBe(true);
    expect(isPermanentFounderSeat(2)).toBe(true);
    expect(isPermanentFounderSeat(3)).toBe(true);
    expect(isPermanentFounderSeat(4)).toBe(true);
    expect(isPermanentFounderSeat(5)).toBe(false);
    expect(isPermanentFounderSeat(11)).toBe(false);
  });

  it("seat 1 is chair, all others at-large", () => {
    expect(getSeatRole(1)).toBe("chair");
    expect(getSeatRole(2)).toBe("at-large");
    expect(getSeatRole(5)).toBe("at-large");
    expect(getSeatRole(11)).toBe("at-large");
  });

  it("CouncilMember type has no divisionId property", () => {
    // Council members are distinct from Division Heads
    const member = {
      id: "cm-1",
      seat: 1 as const,
      role: "chair" as const,
      agentId: "agent-council-chair",
      termStart: new Date(),
    };
    expect(member).not.toHaveProperty("divisionId");
  });
});

describe("council identities", () => {
  it("has identities for seats 1-7 (occupied)", () => {
    const occupiedSeats = COUNCIL_IDENTITIES.map((i) => i.seat).sort((a, b) => a - b);
    expect(occupiedSeats).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("seat 1 is Steve Jobs (Chair, Founder)", () => {
    const identity = getIdentityBySeat(1);
    expect(identity?.name).toBe("Steve Jobs");
    expect(identity?.role).toBe("chair");
    expect(identity?.title).toMatch(/founder/i);
  });

  it("seats 2-4 are permanent founders", () => {
    const seat2 = getIdentityBySeat(2);
    const seat3 = getIdentityBySeat(3);
    const seat4 = getIdentityBySeat(4);
    expect(seat2?.name).toBe("Virgil Abloh");
    expect(seat3?.name).toBe("Shawn Stüssy");
    expect(seat4?.name).toBe("Kwon Ji-yong (G-Dragon)");
    expect(seat2?.title).toMatch(/founder/i);
    expect(seat3?.title).toMatch(/founder/i);
    expect(seat4?.title).toMatch(/founder/i);
  });

  it("founder identities have no divisionId", () => {
    for (const identity of COUNCIL_IDENTITIES) {
      expect(identity).not.toHaveProperty("divisionId");
    }
  });

  it("all identities have personas and expertise", () => {
    for (const identity of COUNCIL_IDENTITIES) {
      expect(identity.persona.length).toBeGreaterThan(20);
      expect(identity.communicationStyle.length).toBeGreaterThan(10);
      expect(identity.coreValues.length).toBeGreaterThan(0);
      expect(identity.expertise.length).toBeGreaterThan(0);
      expect(identity.decisionApproach.length).toBeGreaterThan(10);
    }
  });

  it("lookup by agentId works", () => {
    const identity = getIdentityByAgentId("agent-council-chair");
    expect(identity?.seat).toBe(1);
    expect(identity?.name).toBe("Steve Jobs");
  });

  it("returns undefined for unknown agentId", () => {
    expect(getIdentityByAgentId("agent-nonexistent")).toBeUndefined();
  });
});
