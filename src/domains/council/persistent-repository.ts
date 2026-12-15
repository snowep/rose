import { db } from "@/db/index";
import {
  agendaItems,
  conversationParticipants,
  conversations,
  councilMembers,
  councilSessions,
  decisions,
  dissents,
  executions,
  messages,
  proposals,
  votes,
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
  SessionParticipant,
} from "./types";

export type DbCouncilMember = typeof councilMembers.$inferSelect;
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

async function mapDbDecision(d: DbDecision): Promise<{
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
}> {
  // Reconstruct actual vote identities from the persisted votes table,
  // linked via the decision's proposal. Do not use empty strings.
  const decisionVotes = await db
    .select({ memberId: votes.memberId, vote: votes.vote })
    .from(votes)
    .innerJoin(proposals, eq(votes.proposalId, proposals.id))
    .where(eq(proposals.id, d.proposalId));

  const yes: string[] = [];
  const no: string[] = [];
  const abstain: string[] = [];
  const absent: string[] = [];

  for (const v of decisionVotes) {
    if (v.vote === "yes") yes.push(v.memberId);
    else if (v.vote === "no") no.push(v.memberId);
    else if (v.vote === "abstain") abstain.push(v.memberId);
  }

  // Fetch dissent records with actual rationales.
  const decisionDissents = await db
    .select({ memberId: dissents.memberId, rationale: dissents.rationale })
    .from(dissents)
    .where(eq(dissents.decisionId, d.id));

  return {
    id: d.id,
    sessionId: d.sessionId,
    proposalId: d.proposalId,
    motion: d.motion,
    proposerId: d.proposerId,
    vote: {
      yes,
      no,
      abstain,
      absent,
      quorumMet: Boolean(d.quorumMet),
    },
    outcome: d.outcome,
    dissentingOpinions: decisionDissents.map((d) => ({
      memberId: d.memberId,
      rationale: d.rationale,
    })),
    createdAt: new Date(d.createdAt),
    implementedAt: d.implementedAt ? new Date(d.implementedAt) : undefined,
  };
}

async function mapDbCouncilSession(
  s: DbCouncilSession & { agendaItems?: DbAgendaItem[]; decisions?: DbDecision[] },
) {
  if (!s.id) throw new Error("Session missing id");
  const decisionList = await Promise.all((s.decisions ?? []).map((d) => mapDbDecision(d)));

  // Build participant list from the linked conversation, if any.
  const participants: SessionParticipant[] = [];
  if (s.conversationId) {
    const convParticipants = await db
      .select({
        actorId: conversationParticipants.actorId,
        actorType: conversationParticipants.actorType,
        joinedAt: conversationParticipants.joinedAt,
        leftAt: conversationParticipants.leftAt,
      })
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, s.conversationId));
    // Resolve council member participants to their seat and role.
    for (const p of convParticipants) {
      if (p.actorType === "council_member") {
        const member = await db
          .select({
            seat: councilMembers.seat,
            role: councilMembers.role,
            agentId: councilMembers.agentId,
          })
          .from(councilMembers)
          .where(eq(councilMembers.agentId, p.actorId))
          .limit(1);
        if (member[0]) {
          participants.push({
            agentId: member[0].agentId,
            seat: member[0].seat as CouncilSeatNumber,
            role: member[0].role as "permanent-founder" | "at-large",
            leftAt: p.leftAt ? new Date(p.leftAt) : null,
          });
        }
      }
    }
  }

  return {
    id: s.id,
    type: s.type as "initial-founder-seating" | "ordinary",
    convenedBy: s.convenedBy,
    convenedAt: new Date(s.convenedAt),
    closedAt: s.closedAt ? new Date(s.closedAt) : undefined,
    status: s.status,
    agenda: (s.agendaItems ?? []).map(mapDbAgendaItem),
    quorum: s.quorum,
    quorumAchieved: Boolean(s.quorumAchieved),
    conversationId: s.conversationId ?? undefined,
    participants,
    decisions: decisionList,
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

  /** Retrieve all members including inactive historical records. */
  async getAllMembers(): Promise<CouncilMember[]> {
    const rows = await db.select().from(councilMembers).orderBy(asc(councilMembers.seat));
    return rows.map(mapDbCouncilMember);
  }

  /** Retrieve all members at a given seat, including inactive history. */
  async getMemberHistoryBySeat(seat: CouncilSeatNumber): Promise<CouncilMember[]> {
    const rows = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, seat))
      .orderBy(asc(councilMembers.createdAt));
    return rows.map(mapDbCouncilMember);
  }

  async upsertMember(member: CouncilMember): Promise<void> {
    // New appointments must create new membership IDs; never overwrite an
    // existing historical record. Conflict on seat means the seat is occupied
    // (active or inactive) and the caller must archive first.
    await db.insert(councilMembers).values({
      id: member.id,
      seat: member.seat,
      role: member.role,
      agentId: member.agentId,
      termStart: member.termStart,
      termEnd: member.termEnd,
      electedAt: member.electedAt,
      updatedAt: new Date(),
    });
  }

  /** Archive a member by setting active=false. Preserves the membership ID
   *  and all historical relationships (executions, conversations, votes). */
  async archiveMember(seat: CouncilSeatNumber): Promise<void> {
    await db
      .update(councilMembers)
      .set({ active: false, updatedAt: new Date() })
      .where(and(eq(councilMembers.seat, seat), eq(councilMembers.active, true)));
  }

  /** Alias for backward compatibility; use archiveMember() instead. */
  async removeMember(seat: CouncilSeatNumber): Promise<void> {
    await this.archiveMember(seat);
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
        await mapDbCouncilSession({
          ...sess,
          agendaItems: agenda,
          decisions: sessionDecisions,
        }),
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
        type: session.type,
        convenedBy: session.convenedBy,
        convenedAt: session.convenedAt,
        closedAt: session.closedAt,
        status: session.status,
        quorum: session.quorum,
        quorumAchieved: session.quorumAchieved,
        conversationId: session.conversationId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: councilSessions.id,
        set: {
          type: session.type,
          convenedBy: session.convenedBy,
          convenedAt: session.convenedAt,
          closedAt: session.closedAt,
          status: session.status,
          quorum: session.quorum,
          quorumAchieved: session.quorumAchieved,
          conversationId: session.conversationId,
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
    // For decisions without explicit session join, we return with empty session context.
    // Vote identities are reconstructed from the persisted votes table via mapDbDecision.
    return Promise.all(rows.map((d) => mapDbDecision(d)));
  }

  async getDecisionById(id: string): Promise<Decision | null> {
    const rows = await db.select().from(decisions).where(eq(decisions.id, id));
    const row = rows.find((r) => r.id === id);
    if (!row || !row.id) return null;
    return mapDbDecision(row);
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

  async removeParticipant(
    conversationId: string,
    actorId: string,
    actorType: string,
  ): Promise<void> {
    await db
      .update(conversationParticipants)
      .set({ leftAt: new Date() })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.actorId, actorId),
          eq(
            conversationParticipants.actorType,
            actorType as "owner" | "council_member" | "system",
          ),
        ),
      );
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
