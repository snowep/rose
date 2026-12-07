import { db } from "@/db";
import { dissents, proposals, votes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { COUNCIL_QUORUM, COUNCIL_SEATS, isPermanentFounderSeat } from "./constants";
import { persistentCouncilRepository } from "./persistent-repository";
import type {
  AgendaItem,
  CouncilMember,
  CouncilSeatNumber,
  CouncilSession,
  Decision,
  SessionParticipant,
  VoteRecord,
} from "./types";

export interface DissentInput {
  memberId: string;
  rationale: string;
}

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

  async conveneSession(
    agenda: AgendaItem[],
    sessionType: "initial-founder-seating" | "ordinary" = "ordinary",
  ): Promise<CouncilSession> {
    const session: CouncilSession = {
      id: randomUUID(),
      type: sessionType,
      convenedBy: "principal",
      convenedAt: new Date(),
      status: "scheduled",
      agenda,
      quorum: COUNCIL_QUORUM,
      quorumAchieved: false,
      conversationId: undefined,
      participants: [],
      decisions: [],
    };

    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async getSession(id: string): Promise<CouncilSession | null> {
    return persistentCouncilRepository.getSessionById(id);
  }

  async getSessions(): Promise<CouncilSession[]> {
    return persistentCouncilRepository.getSessions();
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

  async startSession(sessionId: string): Promise<CouncilSession | null> {
    const session = await this.getSession(sessionId);
    if (!session) return null;
    if (session.status !== "scheduled") {
      throw new Error(`Session ${sessionId} is not in scheduled state`);
    }
    session.status = "active";
    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async completeSession(sessionId: string): Promise<CouncilSession | null> {
    const session = await this.getSession(sessionId);
    if (!session) return null;
    if (session.status !== "active") {
      throw new Error(`Session ${sessionId} is not in active state`);
    }
    session.status = "closed";
    session.closedAt = new Date();
    // Compute quorum from actual active members, not caller assertion.
    const activeMembers = await this.getAllMembers();
    session.quorumAchieved = activeMembers.length >= session.quorum;
    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async cancelSession(sessionId: string): Promise<CouncilSession | null> {
    const session = await this.getSession(sessionId);
    if (!session) return null;
    if (session.status === "closed") {
      throw new Error(`Session ${sessionId} is already closed`);
    }
    session.status = "cancelled";
    session.closedAt = new Date();
    await persistentCouncilRepository.upsertSession(session);
    return session;
  }

  async getSessionParticipants(sessionId: string): Promise<SessionParticipant[]> {
    const session = await this.getSession(sessionId);
    if (!session) return [];
    return session.participants;
  }

  async recordDecision(
    sessionId: string,
    proposalId: string,
    motion: string,
    proposerId: string,
    vote: VoteRecord,
    dissentRationales: DissentInput[] = [],
  ): Promise<Decision | null> {
    const session = await this.getSession(sessionId);
    if (!session || session.status !== "active") return null;

    // Validate the referenced proposal exists before inserting a decision.
    const proposal = await db.select().from(proposals).where(eq(proposals.id, proposalId)).limit(1);
    if (!proposal[0]) {
      throw new Error(`Proposal ${proposalId} not found`);
    }

    const quorumMet = vote.yes.length + vote.no.length + vote.abstain.length >= session.quorum;
    const yesCount = vote.yes.length;
    const noCount = vote.no.length;
    let outcome: Decision["outcome"] = "tabled";

    if (quorumMet) {
      outcome = yesCount > noCount ? "passed" : yesCount < noCount ? "failed" : "tabled";
    }

    const decisionId = randomUUID();
    const decision: Decision = {
      id: decisionId,
      sessionId,
      proposalId,
      motion,
      proposerId,
      vote: { ...vote, quorumMet },
      outcome,
      dissentingOpinions: dissentRationales.map((d) => ({
        memberId: d.memberId,
        rationale: d.rationale,
      })),
      createdAt: new Date(),
    };

    try {
      await persistentCouncilRepository.upsertDecision(decision);

      // Persist dissent records with actual rationales.
      for (const dissent of dissentRationales) {
        await db.insert(dissents).values({
          id: randomUUID(),
          decisionId,
          memberId: dissent.memberId,
          rationale: dissent.rationale,
          createdAt: new Date(),
        });
      }

      // Persist vote identities so they can be reconstructed later.
      for (const yesId of vote.yes) {
        await db.insert(votes).values({
          id: randomUUID(),
          proposalId,
          memberId: yesId,
          vote: "yes",
          rationale: null,
          createdAt: new Date(),
        });
      }
      for (const noId of vote.no) {
        await db.insert(votes).values({
          id: randomUUID(),
          proposalId,
          memberId: noId,
          vote: "no",
          rationale: null,
          createdAt: new Date(),
        });
      }
      for (const abstainId of vote.abstain) {
        await db.insert(votes).values({
          id: randomUUID(),
          proposalId,
          memberId: abstainId,
          vote: "abstain",
          rationale: null,
          createdAt: new Date(),
        });
      }

      session.decisions.push({
        id: decisionId,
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
    } catch (error) {
      if (error instanceof Error && /FOREIGN KEY|foreign key/.test(error.message)) {
        throw new Error(`Foreign key violation recording decision: ${error.message}`);
      }
      throw error;
    }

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
