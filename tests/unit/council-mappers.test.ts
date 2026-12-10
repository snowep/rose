import { mapDbCouncilMember } from "@/domains/council/mappers";
import type { DbCouncilMember } from "@/domains/council/persistent-repository";
import { describe, expect, it } from "vitest";

const baseRow: Partial<DbCouncilMember> & {
  seat: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
} = {
  id: "cm-1",
  seat: 1,
  role: "permanent-founder",
  agentId: "agent-1",
  termStart: new Date("2026-01-01"),
  termEnd: null,
  electedAt: null,
  active: true,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

describe("council member mappers", () => {
  it("maps valid seats 1-11", () => {
    for (const seat of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      const member = mapDbCouncilMember({ ...baseRow, seat } as DbCouncilMember);
      expect(member.seat).toBe(seat);
    }
  });

  it("rejects seat 0", () => {
    expect(() => mapDbCouncilMember({ ...baseRow, seat: 0 } as DbCouncilMember)).toThrow();
  });

  it("rejects seat 12", () => {
    expect(() => mapDbCouncilMember({ ...baseRow, seat: 12 } as DbCouncilMember)).toThrow();
  });

  it("rejects negative seat", () => {
    expect(() => mapDbCouncilMember({ ...baseRow, seat: -1 } as DbCouncilMember)).toThrow();
  });

  it("rejects non-integer seat", () => {
    expect(() => mapDbCouncilMember({ ...baseRow, seat: 1.5 } as DbCouncilMember)).toThrow();
  });
});
