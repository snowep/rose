import {
  COUNCIL_QUORUM,
  COUNCIL_SEATS,
  CouncilSeatNumber,
  PERMANENT_FOUNDER_SEATS,
} from "./constants";

export interface CouncilRepository {
  getMembers(): Promise<CouncilMember[]>;
  getMemberBySeat(seat: CouncilSeatNumber): Promise<CouncilMember | null>;
  getMemberById(id: string): Promise<CouncilMember | null>;
  upsertMember(member: CouncilMember): Promise<void>;
  removeMember(seat: CouncilSeatNumber): Promise<void>;
  archiveMember(seat: CouncilSeatNumber): Promise<void>;
  getAllMembers(): Promise<CouncilMember[]>;
  getMemberHistoryBySeat(seat: CouncilSeatNumber): Promise<CouncilMember[]>;

  getSessions(): Promise<CouncilSession[]>;
  getSessionById(id: string): Promise<CouncilSession | null>;
  upsertSession(session: CouncilSession): Promise<void>;

  getDecisions(): Promise<Decision[]>;
  getDecisionById(id: string): Promise<Decision | null>;
  upsertDecision(decision: Decision): Promise<void>;
}

export interface CouncilSession {
  id: string;
  type: "initial-founder-seating" | "ordinary";
  convenedBy: "principal";
  convenedAt: Date;
  closedAt?: Date;
  status: "scheduled" | "active" | "closed" | "cancelled";
  agenda: AgendaItem[];
  quorum: number;
  quorumAchieved: boolean;
  conversationId?: string;
  participants: SessionParticipant[];
  decisions: DecisionRef[];
}

export interface SessionParticipant {
  agentId: string;
  seat: CouncilSeatNumber;
  role: "permanent-founder" | "at-large";
  leftAt: Date | null;
}

export interface AgendaItem {
  id: string;
  sessionId: string;
  title: string;
  description: string;
  proposerId: string;
  status: "pending" | "discussing" | "voting" | "decided" | "tabled";
  order: number;
  createdAt: Date;
}

export interface DecisionRef {
  id: string;
  sessionId: string;
  proposalId: string;
  motion: string;
  proposerId: string;
  vote: VoteRecord;
  outcome: "passed" | "failed" | "tabled";
  dissentingOpinions: Dissent[];
  createdAt: Date;
  implementedAt?: Date;
  decidedAt?: Date;
}

export interface Decision {
  id: string;
  sessionId: string;
  proposalId: string;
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

export interface CouncilMember {
  id: string;
  seat: CouncilSeatNumber;
  role: "permanent-founder" | "at-large";
  agentId: string;
  termStart: Date;
  termEnd?: Date;
  electedAt?: Date;
}

export interface CouncilSeatState {
  member: CouncilMember | null;
  occupied: boolean;
  votingState?: "yes" | "no" | "abstain" | "pending";
  presence: "present" | "absent" | "speaking";
}

export { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS, type CouncilSeatNumber };

export function isPermanentFounderSeat(seat: number): boolean {
  return (PERMANENT_FOUNDER_SEATS as readonly number[]).includes(seat);
}

/** Seat number is a location allocation, not a hierarchy — all roles classify by founder status. */
export function getSeatRole(seat: number): "permanent-founder" | "at-large" {
  return isPermanentFounderSeat(seat) ? "permanent-founder" : "at-large";
}

export { COUNCIL_QUORUM };
