/**
 * Canonical Council governance constants.
 *
 * Single source of truth for council size, quorum, founder rules and
 * evaluation windows. The UI, API routes, services, database defaults and
 * tests must import from here — never hardcode these values.
 */

export const COUNCIL_SIZE = 11;

/** Quorum for binding Council decisions: 6 of 11 seats. */
export const COUNCIL_QUORUM = 6;

/** Permanent founder seats (1-4). All four founders are strictly equal. */
export const PERMANENT_FOUNDER_SEATS = [1, 2, 3, 4] as const;

export const PERMANENT_FOUNDER_COUNT = 4;

/** Founder approval threshold for candidate acceptance: 3 of 4 founders. */
export const FOUNDER_APPROVALS_REQUIRED = 3;

/** Council approval threshold: 6 of 11 seats (occupied seats only vote). */
export const COUNCIL_APPROVALS_REQUIRED = 6;

/** Replacement evaluation window: the five most recent completed meetings. */
export const FIVE_MEETING_WINDOW = 5;

export type CouncilSeatNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const COUNCIL_SEATS: CouncilSeatNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function isPermanentFounderSeat(seat: number): boolean {
  return (PERMANENT_FOUNDER_SEATS as readonly number[]).includes(seat);
}
