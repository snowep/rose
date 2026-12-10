import type { DbCouncilMember } from "@/domains/council/persistent-repository";
import { describe, expect, it } from "vitest";
import { mapDbCouncilMember, mapRawCouncilMember } from "@/domains/council/mappers";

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

  it("maps raw rows with date fields", () => {
    const member = mapRawCouncilMember({
      ...baseRow,
      termStart: new Date("2026-01-01"),
      termEnd: new Date("2026-06-01"),
      electedAt: new Date("2025-12-01"),
      id: "cm-1",
      agentId: "agent-1",
      role: "permanent-founder",
    } as { id: string; seat: number; role: "permanent-founder" | "at-large"; agentId: string; termStart: Date; termEnd: Date | null; electedAt: Date | null });
    expect(member.seat).toBe(1);
    expect(member.termStart).toEqual(new Date("2026-01-01"));
    expect(member.termEnd).toEqual(new Date("2026-06-01"));
    expect(member.electedAt).toEqual(new Date("2025-12-01"));
  });

  it("maps raw rows with numeric timestamps", () => {
    const member = mapRawCouncilMember({
      ...baseRow,
      termStart: new Date("2026-01-01").getTime(),
      termEnd: null,
      electedAt: null,
      id: "cm-1",
      agentId: "agent-1",
      role: "permanent-founder",
    } as { id: string; seat: number; role: "permanent-founder" | "at-large"; agentId: string; termStart: number; termEnd: number | null; electedAt: number | null });
    expect(member.termStart.getTime()).toBe(new Date("2026-01-01").getTime());
  });
});
