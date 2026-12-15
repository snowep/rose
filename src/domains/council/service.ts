import { db } from "@/db";
import { councilMembers, proposals } from "@/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  COUNCIL_QUORUM,
  COUNCIL_SEATS,
  isPermanentFounderSeat,
  PERMANENT_FOUNDER_COUNT,
} from "./constants";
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
    sessionId: string = randomUUID(),
  ): Promise<CouncilSession> {
    // SESSION-09: Create a conversation for the session transcript and link it to
    // the session so a newly created session always has a transcript source.
    const conversationId = randomUUID();
    const now = new Date();
    await persistentCouncilRepository.createConversation({
      id: conversationId,
      type: "council-wide",
      title: `Council Session — ${sessionType}`,
      ownerId: "principal",
      status: "active",
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    // SESSION-02: Auto-add founder participants for initial-founder-seating sessions
    const participants: SessionParticipant[] = [];
    if (sessionType === "initial-founder-seating") {
      const founders = await this.getAllMembers();
      for (const founder of founders.filter((m) => m.role === "permanent-founder")) {
        participants.push({
          agentId: founder.agentId,
          seat: founder.seat as CouncilSeatNumber,
          role: "permanent-founder",
          leftAt: null,
        });
        // Also add to conversation participants for transcript tracking
        await persistentCouncilRepository.addParticipant({
          id: randomUUID(),
          conversationId,
          actorType: "council_member",
          actorId: founder.agentId,
          joinedAt: now,
          leftAt: null,
        });
      }
    }

    const session: CouncilSession = {
      id: sessionId,
      type: sessionType,
      convenedBy: "principal",
      convenedAt: now,
      status: "scheduled",
      agenda,
      quorum: COUNCIL_QUORUM,
      quorumAchieved: false,
      conversationId,
      participants,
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
    // SESSION-08: Compute quorum from actual eligible participants (attendees),
    // not from every occupied member. Initial-founder-seating sessions use a
    // founder quorum (the four founders) instead of the ordinary quorum of six.
    const founderAttendees = session.participants.filter(
      (p) => p.role === "permanent-founder" && p.leftAt == null,
    ).length;

    const attendees = session.participants.filter((p) => p.leftAt == null);
    if (session.type === "initial-founder-seating") {
      session.quorumAchieved = founderAttendees >= PERMANENT_FOUNDER_COUNT;
    } else {
      session.quorumAchieved = attendees.length >= session.quorum;
    }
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

  async addSessionParticipant(
    sessionId: string,
    actorId: string,
    actorType: string,
  ): Promise<SessionParticipant> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    if (!session.conversationId) {
      throw new Error(`Session ${sessionId} has no linked conversation`);
    }
    if (actorType !== "council_member") {
      throw new Error("Only council members can be recorded as session participants");
    }
    const member = await this.getMemberByAgentId(actorId);
    if (!member) {
      throw new Error(`Actor ${actorId} is not a council member`);
    }

    await persistentCouncilRepository.addParticipant({
      id: randomUUID(),
      conversationId: session.conversationId,
      actorType: "council_member",
      actorId,
      joinedAt: new Date(),
      leftAt: null,
    });

    return {
      agentId: actorId,
      seat: member.seat as CouncilSeatNumber,
      role: member.role as "permanent-founder" | "at-large",
      leftAt: null,
    };
  }

  async removeSessionParticipant(
    sessionId: string,
    actorId: string,
    actorType: string,
  ): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    if (!session.conversationId) {
      throw new Error(`Session ${sessionId} has no linked conversation`);
    }
    await persistentCouncilRepository.removeParticipant(session.conversationId, actorId, actorType);
  }

  private async getMemberByAgentId(agentId: string) {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.agentId, agentId))
      .limit(1);
    return rows[0] ?? null;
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

    const quorumMet = vote.yes.length + vote.no.length >= session.quorum;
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

    // Persist decision, dissents, and votes atomically.
    const {
      decisions: decisionsTable,
      votes: votesTable,
      dissents: dissentsTable,
    } = await import("@/db/schema");
    await db.transaction((tx) => {
      tx.insert(decisionsTable)
        .values({
          id: decisionId,
          sessionId,
          proposalId,
          motion,
          proposerId,
          outcome,
          yesCount: vote.yes.length,
          noCount: vote.no.length,
          abstainCount: vote.abstain.length,
          absentCount: vote.absent.length,
          quorumMet,
          createdAt: new Date(),
        })
        .run();

      for (const dissent of dissentRationales) {
        tx.insert(dissentsTable)
          .values({
            id: randomUUID(),
            decisionId,
            memberId: dissent.memberId,
            rationale: dissent.rationale,
            createdAt: new Date(),
          })
          .run();
      }

      for (const yesId of vote.yes) {
        tx.insert(votesTable)
          .values({
            id: randomUUID(),
            proposalId,
            memberId: yesId,
            vote: "yes",
            rationale: null,
            createdAt: new Date(),
          })
          .run();
      }
      for (const noId of vote.no) {
        tx.insert(votesTable)
          .values({
            id: randomUUID(),
            proposalId,
            memberId: noId,
            vote: "no",
            rationale: null,
            createdAt: new Date(),
          })
          .run();
      }
      for (const abstainId of vote.abstain) {
        tx.insert(votesTable)
          .values({
            id: randomUUID(),
            proposalId,
            memberId: abstainId,
            vote: "abstain",
            rationale: null,
            createdAt: new Date(),
          })
          .run();
      }
    });

    // Persist the decision reference on the session (outside the atomic block).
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
