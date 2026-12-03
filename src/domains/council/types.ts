export interface CouncilRepository {
  getMembers(): Promise<CouncilMember[]>;
  getMemberBySeat(seat: CouncilSeatNumber): Promise<CouncilMember | null>;
  getMemberById(id: string): Promise<CouncilMember | null>;
  upsertMember(member: CouncilMember): Promise<void>;
  removeMember(seat: CouncilSeatNumber): Promise<void>;

  getSessions(): Promise<CouncilSession[]>;
  getSessionById(id: string): Promise<CouncilSession | null>;
  upsertSession(session: CouncilSession): Promise<void>;

  getDecisions(): Promise<Decision[]>;
  getDecisionById(id: string): Promise<Decision | null>;
  upsertDecision(decision: Decision): Promise<void>;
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
  role: "chair" | "at-large";
  divisionId?: never; // Council members do not have divisions; Division Heads are separate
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

export type CouncilSeatNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const COUNCIL_SEATS: CouncilSeatNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const PERMANENT_FOUNDER_SEATS: CouncilSeatNumber[] = [1, 2, 3, 4];

export function isPermanentFounderSeat(seat: number): boolean {
  return PERMANENT_FOUNDER_SEATS.includes(seat as CouncilSeatNumber);
}

export function getSeatRole(seat: number): "chair" | "at-large" {
  if (seat === 1) return "chair";
  // Seats 2, 3, 4 are Permanent Founder at-large members (cannot be replaced)
  // Seats 5, 6, 7 are Replaceable at-large members
  // Seats 8, 9, 10, 11 are vacant
  return "at-large";
}
