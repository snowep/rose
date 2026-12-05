import { randomUUID } from "node:crypto";
import { COUNCIL_QUORUM, COUNCIL_SEATS, isPermanentFounderSeat } from "./constants";
import { persistentCouncilRepository } from "./persistent-repository";
import type {
  AgendaItem,
  CouncilMember,
  CouncilSeatNumber,
  CouncilSession,
  Decision,
  VoteRecord,
} from "./types";

export class CouncilService {
  async getAllMembers(): Promise<CouncilMember[]> {
    return persistentCouncilRepository.getMembers();
  }

  async getMemberBySeat(seat: CouncilSeatNumber): Promise<CouncilMember | null> {
    return persistentCouncilRepository.getMemberBySeat(seat);
  }

  async getOccupiedSeats(): Promise<CouncilSeatNumber[]> {
    const members = await this.getAllMembers();
    return members.map((m) => m.seat as CouncilSeatNumber).filter((s) => COUNCIL_SEATS.includes(s));
  }

  async getVacantSeats(): Promise<CouncilSeatNumber[]> {
    const occupied = await this.getOccupiedSeats();
    return COUNCIL_SEATS.filter((s) => !occupied.includes(s));
  }

  async isSeatPermanent(seat: number): Promise<boolean> {
    return isPermanentFounderSeat(seat);
  }

  async getSeatRole(seat: number): Promise<"permanent-founder" | "at-large"> {
    return isPermanentFounderSeat(seat) ? "permanent-founder" : "at-large";
  }

  async conveneSession(agenda: AgendaItem[]): Promise<CouncilSession> {
    const session: CouncilSession = {
      id: randomUUID(),
      convenedBy: "principal",
      convenedAt: new Date(),
      status: "active",
      agenda,
      quorum: COUNCIL_QUORUM,
      decisions: [],
    };

    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async getSession(id: string): Promise<CouncilSession | null> {
    return persistentCouncilRepository.getSessionById(id);
  }

  async getActiveSession(): Promise<CouncilSession | null> {
    const sessions = await persistentCouncilRepository.getSessions();
    return sessions.find((s) => s.status === "active") ?? null;
  }

  async closeSession(sessionId: string): Promise<CouncilSession | null> {
    const session = await this.getSession(sessionId);
    if (!session) return null;

    session.status = "closed";
    session.closedAt = new Date();
    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async recordDecision(
    sessionId: string,
    motion: string,
    proposerId: string,
    vote: VoteRecord,
  ): Promise<Decision | null> {
    const session = await this.getSession(sessionId);
    if (!session || session.status !== "active") return null;

    const quorumMet = vote.yes.length + vote.no.length + vote.abstain.length >= session.quorum;
    const yesCount = vote.yes.length;
    const noCount = vote.no.length;
    let outcome: Decision["outcome"] = "tabled";

    if (quorumMet) {
      outcome = yesCount > noCount ? "passed" : yesCount < noCount ? "failed" : "tabled";
    }

    const proposalId = randomUUID();
    const decision: Decision = {
      id: randomUUID(),
      sessionId,
      proposalId,
      motion,
      proposerId,
      vote: { ...vote, quorumMet },
      outcome,
      dissentingOpinions: vote.no.map((memberId) => ({ memberId, rationale: "Recorded dissent" })),
      createdAt: new Date(),
    };

    await persistentCouncilRepository.upsertDecision(decision);

    session.decisions.push({
      id: decision.id,
      sessionId,
      proposalId,
      motion,
      proposerId: decision.proposerId,
      vote: decision.vote,
      outcome,
      dissentingOpinions: decision.dissentingOpinions,
      createdAt: decision.createdAt,
      decidedAt: decision.createdAt,
    });
    await persistentCouncilRepository.upsertSession(session);

    return decision;
  }

  async getDecisions(): Promise<Decision[]> {
    return persistentCouncilRepository.getDecisions();
  }

  async getDecisionsBySession(sessionId: string): Promise<Decision[]> {
    const decisions = await this.getDecisions();
    return decisions.filter((d) => d.sessionId === sessionId);
  }
}

export const councilService = new CouncilService();
