import type { DivisionId } from "@/domains/divisions/types";

export interface CouncilMember {
  id: string;
  seat: number;
  role: "chair" | "division-head" | "at-large";
  divisionId?: DivisionId;
  agentId: string;
  termStart: Date;
  termEnd?: Date;
  electedAt?: Date;
}

export interface CouncilSession {
  id: string;
  convenedBy: "principal" | "chair";
  convenedAt: Date;
  closedAt?: Date;
  status: "scheduled" | "active" | "closed" | "cancelled";
  agenda: AgendaItem[];
  quorum: number;
  decisions: DecisionRef[];
}

export interface AgendaItem {
  id: string;
  title: string;
  description: string;
  proposerId: string;
  status: "pending" | "discussing" | "voting" | "decided" | "tabled";
  order: number;
}

export interface DecisionRef {
  id: string;
  motion: string;
  outcome: "passed" | "failed" | "tabled";
  decidedAt: Date;
}

export interface Decision {
  id: string;
  sessionId: string;
  motion: string;
  proposerId: string;
  vote: VoteRecord;
  outcome: "passed" | "failed" | "tabled";
  dissentingOpinions: Dissent[];
  createdAt: Date;
  implementedAt?: Date;
}

export interface VoteRecord {
  yes: string[];
  no: string[];
  abstain: string[];
  absent: string[];
  quorumMet: boolean;
}

export interface Dissent {
  memberId: string;
  rationale: string;
}

export interface CouncilSeatState {
  member: CouncilMember | null;
  occupied: boolean;
  votingState?: "yes" | "no" | "abstain" | "pending";
  presence: "present" | "absent" | "speaking";
}

export type CouncilSeatNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const COUNCIL_SEATS: CouncilSeatNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const PERMANENT_FOUNDER_SEATS: CouncilSeatNumber[] = [1, 2, 3, 4];

export function isPermanentFounderSeat(seat: number): boolean {
  return PERMANENT_FOUNDER_SEATS.includes(seat as CouncilSeatNumber);
}

export function getSeatRole(seat: number): "chair" | "division-head" | "at-large" {
  if (seat === 1) return "chair";
  if (seat >= 2 && seat <= 7) return "division-head";
  return "at-large";
}
