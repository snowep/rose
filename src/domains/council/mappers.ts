import type { CouncilMember, CouncilSeatNumber } from "./types";
import type { DbCouncilMember } from "./persistent-repository";

/** Validates that a seat number is a valid CouncilSeatNumber (1-11). */
function validateSeat(seat: number): CouncilSeatNumber {
  if (!Number.isInteger(seat)) {
    throw new Error(`Invalid seat: ${seat} is not an integer`);
  }
  if (seat < 1 || seat > 11) {
    throw new Error(`Invalid seat: ${seat} is outside valid range 1-11`);
  }
  return seat as CouncilSeatNumber;
}

/** Maps a database CouncilMember row to the domain CouncilMember type with validation. */
export function mapDbCouncilMember(row: DbCouncilMember): CouncilMember {
  return {
    id: row.id,
    seat: validateSeat(row.seat),
    role: row.role,
    agentId: row.agentId,
    termStart: new Date(row.termStart),
    termEnd: row.termEnd ? new Date(row.termEnd) : undefined,
    electedAt: row.electedAt ? new Date(row.electedAt) : undefined,
  };
}

/** Maps a database row (or raw object with seat: number) to CouncilMember with validation. */
export function mapRawCouncilMember(row: { id: string; seat: number; role: "permanent-founder" | "at-large"; agentId: string; termStart: Date | number; termEnd: Date | number | null; electedAt: Date | number | null }): CouncilMember {
  return {
    id: row.id,
    seat: validateSeat(row.seat),
    role: row.role,
    agentId: row.agentId,
    termStart: row.termStart instanceof Date ? row.termStart : new Date(row.termStart),
    termEnd: row.termEnd ? (row.termEnd instanceof Date ? row.termEnd : new Date(row.termEnd)) : undefined,
    electedAt: row.electedAt ? (row.electedAt instanceof Date ? row.electedAt : new Date(row.electedAt)) : undefined,
  };
}