import type { DbCouncilMember } from "./persistent-repository";
import type { CouncilMember, CouncilSeatNumber } from "./types";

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
