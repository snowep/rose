import { db } from "@/db/index";
import {
  agendaItems,
  conversationParticipants,
  conversations,
  councilMembers,
  councilSessions,
  decisions,
  executions,
  messages,
} from "@/db/schema";
// Division Heads are NOT Council members
// DivisionId is not a property of CouncilMember
import { and, asc, desc, eq } from "drizzle-orm";
import type {
  AgendaItem,
  CouncilMember,
  CouncilRepository,
  CouncilSeatNumber,
  CouncilSession,
  Decision,
} from "./types";

type DbCouncilMember = typeof councilMembers.$inferSelect;
type DbCouncilSession = typeof councilSessions.$inferSelect;
type DbAgendaItem = typeof agendaItems.$inferSelect;
type DbDecision = typeof decisions.$inferSelect;
type DbConversation = typeof conversations.$inferSelect;
type DbMessage = typeof messages.$inferSelect;
type DbExecution = typeof executions.$inferSelect;
type DbConversationParticipant = typeof conversationParticipants.$inferSelect;

function mapDbCouncilMember(m: DbCouncilMember): CouncilMember {
  return {
    id: m.id,
    seat: m.seat as CouncilSeatNumber,
    role: m.role,
    agentId: m.agentId,
    termStart: new Date(m.termStart),
    termEnd: m.termEnd ? new Date(m.termEnd) : undefined,
    electedAt: m.electedAt ? new Date(m.electedAt) : undefined,
  };
}

function mapDbAgendaItem(item: DbAgendaItem): AgendaItem {
  return {
    id: item.id,
    sessionId: item.sessionId,
    title: item.title,
    description: item.description,
    proposerId: item.proposerId,
    status: item.status,
    order: item.order,
    createdAt: new Date(item.createdAt),
  };
}

function mapDbDecision(
  d: DbDecision,
  sessionId: string,
): {
  id: string;
  sessionId: string;
  proposalId: string;
  motion: string;
  proposerId: string;
  vote: { yes: string[]; no: string[]; abstain: string[]; absent: string[]; quorumMet: boolean };
  outcome: "passed" | "failed" | "tabled";
  dissentingOpinions: { memberId: string; rationale: string }[];
  createdAt: Date;
  implementedAt?: Date;
} {
  return {
    id: d.id,
    sessionId,
    proposalId: d.proposalId,
    motion: d.motion,
    proposerId: d.proposerId,
    vote: {
      yes: Array(d.yesCount).fill(""),
      no: Array(d.noCount).fill(""),
      abstain: Array(d.abstainCount).fill(""),
      absent: Array(d.absentCount).fill(""),
      quorumMet: Boolean(d.quorumMet),
    },
    outcome: d.outcome,
    dissentingOpinions: [],
    createdAt: new Date(d.createdAt),
    implementedAt: d.implementedAt ? new Date(d.implementedAt) : undefined,
  };
}

function mapDbCouncilSession(
  s: DbCouncilSession & { agendaItems?: DbAgendaItem[]; decisions?: DbDecision[] },
) {
  if (!s.id) throw new Error("Session missing id");
  return {
    id: s.id,
    convenedBy: s.convenedBy,
    convenedAt: new Date(s.convenedAt),
    closedAt: s.closedAt ? new Date(s.closedAt) : undefined,
    status: s.status,
    agenda: (s.agendaItems ?? []).map(mapDbAgendaItem),
    quorum: s.quorum,
    decisions: (s.decisions ?? []).map((d) => mapDbDecision(d, s.id)),
  };
}

export class PersistentCouncilRepository implements CouncilRepository {
  async getMembers(): Promise<CouncilMember[]> {
    // Return only active members - active=false means seat is vacant
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.active, true))
      .orderBy(asc(councilMembers.seat));
    return rows.map(mapDbCouncilMember);
  }

  async getMemberBySeat(seat: CouncilSeatNumber): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(and(eq(councilMembers.seat, seat), eq(councilMembers.active, true)));
    const row = rows.find((r) => r.seat === seat);
    if (!row) return null;
    return mapDbCouncilMember(row);
  }

  async getMemberById(id: string): Promise<CouncilMember | null> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(and(eq(councilMembers.id, id), eq(councilMembers.active, true)));
    const row = rows.find((r) => r.id === id);
    if (!row) return null;
    return mapDbCouncilMember(row);
  }

  async upsertMember(member: CouncilMember): Promise<void> {
    await db
      .insert(councilMembers)
      .values({
        id: member.id,
        seat: member.seat,
        role: member.role,
        agentId: member.agentId,
        termStart: member.termStart,
        termEnd: member.termEnd,
        electedAt: member.electedAt,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: councilMembers.seat,
        set: {
          role: member.role,
          agentId: member.agentId,
          termStart: member.termStart,
          termEnd: member.termEnd,
          electedAt: member.electedAt,
          updatedAt: new Date(),
        },
      });
  }

  async removeMember(seat: CouncilSeatNumber): Promise<void> {
    await db.delete(councilMembers).where(eq(councilMembers.seat, seat));
  }

  async getSessions(): Promise<CouncilSession[]> {
    const sessions = await db
      .select()
      .from(councilSessions)
      .orderBy(desc(councilSessions.convenedAt));
    const result: CouncilSession[] = [];
    for (const sess of sessions) {
      const agenda = await db
        .select()
        .from(agendaItems)
        .where(eq(agendaItems.sessionId, sess.id))
        .orderBy(asc(agendaItems.order));
      const sessionDecisions = await db
        .select()
        .from(decisions)
        .where(eq(decisions.sessionId, sess.id));
      result.push(
        mapDbCouncilSession({ ...sess, agendaItems: agenda, decisions: sessionDecisions }),
      );
    }
    return result;
  }

  async getSessionById(id: string): Promise<CouncilSession | null> {
    const sessions = await db.select().from(councilSessions).where(eq(councilSessions.id, id));
    const sess = sessions.find((s) => s.id === id);
    if (!sess) return null;
    const agenda = await db
      .select()
      .from(agendaItems)
      .where(eq(agendaItems.sessionId, id))
      .orderBy(asc(agendaItems.order));
    const sessionDecisions = await db.select().from(decisions).where(eq(decisions.sessionId, id));
    return mapDbCouncilSession({ ...sess, agendaItems: agenda, decisions: sessionDecisions });
  }

  async upsertSession(session: CouncilSession): Promise<void> {
    await db
      .insert(councilSessions)
      .values({
        id: session.id,
        convenedBy: session.convenedBy,
        convenedAt: session.convenedAt,
        closedAt: session.closedAt,
        status: session.status,
        quorum: session.quorum,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: councilSessions.id,
        set: {
          convenedBy: session.convenedBy,
          convenedAt: session.convenedAt,
          closedAt: session.closedAt,
          status: session.status,
          quorum: session.quorum,
          updatedAt: new Date(),
        },
      });

    for (const item of session.agenda) {
      await db
        .insert(agendaItems)
        .values({
          id: item.id,
          sessionId: item.sessionId,
          title: item.title,
          description: item.description,
          proposerId: item.proposerId,
          status: item.status,
          order: item.order,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: agendaItems.id,
          set: {
            title: item.title,
            description: item.description,
            proposerId: item.proposerId,
            status: item.status,
            order: item.order,
            updatedAt: new Date(),
          },
        });
    }

    for (const decision of session.decisions) {
      await db
        .insert(decisions)
        .values({
          id: decision.id,
          sessionId: decision.sessionId,
          proposalId: decision.proposalId,
          motion: decision.motion,
          proposerId: decision.proposerId,
          outcome: decision.outcome,
          yesCount: decision.vote.yes.length,
          noCount: decision.vote.no.length,
          abstainCount: decision.vote.abstain.length,
          absentCount: decision.vote.absent.length,
          quorumMet: decision.vote.quorumMet,
          implementedAt: decision.implementedAt,
          createdAt: new Date(),
        })
        .onConflictDoUpdate({
          target: decisions.id,
          set: {
            motion: decision.motion,
            proposerId: decision.proposerId,
            outcome: decision.outcome,
            yesCount: decision.vote.yes.length,
            noCount: decision.vote.no.length,
            abstainCount: decision.vote.abstain.length,
            absentCount: decision.vote.absent.length,
            quorumMet: decision.vote.quorumMet,
            implementedAt: decision.implementedAt,
          },
        });
    }
  }

  async getDecisions(): Promise<Decision[]> {
    const rows = await db.select().from(decisions).orderBy(desc(decisions.createdAt));
    // For decisions without explicit session join, we return with empty session context
    return rows.map((d) => ({
      id: d.id,
      sessionId: d.sessionId,
      proposalId: d.proposalId,
      motion: d.motion,
      proposerId: d.proposerId,
      vote: {
        yes: Array(d.yesCount).fill(""),
        no: Array(d.noCount).fill(""),
        abstain: Array(d.abstainCount).fill(""),
        absent: Array(d.absentCount).fill(""),
        quorumMet: Boolean(d.quorumMet),
      },
      outcome: d.outcome,
      dissentingOpinions: [],
      createdAt: new Date(d.createdAt),
      implementedAt: d.implementedAt ? new Date(d.implementedAt) : undefined,
    }));
  }

  async getDecisionById(id: string): Promise<Decision | null> {
    const rows = await db.select().from(decisions).where(eq(decisions.id, id));
    const row = rows.find((r) => r.id === id);
    if (!row || !row.id) return null;
    return {
      id: row.id,
      sessionId: row.sessionId,
      proposalId: row.proposalId,
      motion: row.motion,
      proposerId: row.proposerId,
      vote: {
        yes: Array(row.yesCount).fill(""),
        no: Array(row.noCount).fill(""),
        abstain: Array(row.abstainCount).fill(""),
        absent: Array(row.absentCount).fill(""),
        quorumMet: Boolean(row.quorumMet),
      },
      outcome: row.outcome,
      dissentingOpinions: [],
      createdAt: new Date(row.createdAt),
      implementedAt: row.implementedAt ? new Date(row.implementedAt) : undefined,
    };
  }

  async upsertDecision(decision: Decision): Promise<void> {
    await db
      .insert(decisions)
      .values({
        id: decision.id,
        sessionId: decision.sessionId,
        proposalId: decision.proposalId,
        motion: decision.motion,
        proposerId: decision.proposerId,
        outcome: decision.outcome,
        yesCount: decision.vote.yes.length,
        noCount: decision.vote.no.length,
        abstainCount: decision.vote.abstain.length,
        absentCount: decision.vote.absent.length,
        quorumMet: decision.vote.quorumMet,
        implementedAt: decision.implementedAt,
        createdAt: new Date(),
      })
      .onConflictDoUpdate({
        target: decisions.id,
        set: {
          motion: decision.motion,
          proposerId: decision.proposerId,
          outcome: decision.outcome,
          yesCount: decision.vote.yes.length,
          noCount: decision.vote.no.length,
          abstainCount: decision.vote.abstain.length,
          absentCount: decision.vote.absent.length,
          quorumMet: decision.vote.quorumMet,
          implementedAt: decision.implementedAt,
        },
      });
  }

  // Conversation methods for communication service
  async createConversation(data: DbConversation): Promise<DbConversation> {
    const [row] = await db.insert(conversations).values(data).returning();
    if (!row) throw new Error("Failed to create conversation");
    return row;
  }

  async getConversation(id: string): Promise<DbConversation | null> {
    const rows = await db.select().from(conversations).where(eq(conversations.id, id));
    return rows[0] ?? null;
  }

  async getConversationsByOwner(ownerId: string): Promise<DbConversation[]> {
    return db
      .select()
      .from(conversations)
      .where(eq(conversations.ownerId, ownerId))
      .orderBy(desc(conversations.createdAt));
  }

  async addParticipant(data: DbConversationParticipant): Promise<DbConversationParticipant> {
    const [row] = await db.insert(conversationParticipants).values(data).returning();
    if (!row) throw new Error("Failed to create participant");
    return row;
  }

  async getParticipants(conversationId: string): Promise<DbConversationParticipant[]> {
    return db
      .select()
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversationId));
  }

  async createMessage(data: DbMessage): Promise<DbMessage> {
    const [row] = await db.insert(messages).values(data).returning();
    if (!row) throw new Error("Failed to create message");
    return row;
  }

  async getMessages(conversationId: string): Promise<DbMessage[]> {
    return db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));
  }

  async getMessage(id: string): Promise<DbMessage | null> {
    const rows = await db.select().from(messages).where(eq(messages.id, id));
    return rows[0] ?? null;
  }

  async createExecution(data: DbExecution): Promise<DbExecution> {
    const [row] = await db.insert(executions).values(data).returning();
    if (!row) throw new Error("Failed to create execution");
    return row;
  }

  async getExecution(id: string): Promise<DbExecution | null> {
    const rows = await db.select().from(executions).where(eq(executions.id, id));
    return rows[0] ?? null;
  }

  async getExecutionsByConversation(conversationId: string): Promise<DbExecution[]> {
    return db
      .select()
      .from(executions)
      .where(eq(executions.conversationId, conversationId))
      .orderBy(desc(executions.createdAt));
  }

  async updateExecution(
    id: string,
    data: {
      status?: "queued" | "running" | "completed" | "failed" | "cancelled";
      outputMessageId?: string | null;
      errorMessage?: string | null;
      startedAt?: Date | undefined;
      completedAt?: Date | undefined;
      durationMs?: number | undefined;
      updatedAt?: Date;
    },
  ): Promise<void> {
    await db
      .update(executions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(executions.id, id));
  }
}

export const persistentCouncilRepository = new PersistentCouncilRepository();
