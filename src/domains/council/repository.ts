import type { CouncilMember, CouncilSeatNumber, CouncilSession, Decision } from "./types";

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

let membersCache: CouncilMember[] | null = null;
let sessionsCache: CouncilSession[] | null = null;
let decisionsCache: Decision[] | null = null;

export class InMemoryCouncilRepository implements CouncilRepository {
  async getMembers(): Promise<CouncilMember[]> {
    if (!membersCache) {
      membersCache = this.getDefaultMembers();
    }
    return [...membersCache];
  }

  async getMemberBySeat(seat: CouncilSeatNumber): Promise<CouncilMember | null> {
    const members = await this.getMembers();
    return members.find((m) => m.seat === seat) ?? null;
  }

  async getMemberById(id: string): Promise<CouncilMember | null> {
    const members = await this.getMembers();
    return members.find((m) => m.id === id) ?? null;
  }

  async upsertMember(member: CouncilMember): Promise<void> {
    const members = await this.getMembers();
    const idx = members.findIndex((m) => m.seat === member.seat);
    if (idx >= 0) {
      members[idx] = member;
    } else {
      members.push(member);
    }
    membersCache = members;
  }

  async removeMember(seat: CouncilSeatNumber): Promise<void> {
    const members = await this.getMembers();
    membersCache = members.filter((m) => m.seat !== seat);
  }

  async getSessions(): Promise<CouncilSession[]> {
    if (!sessionsCache) {
      sessionsCache = [];
    }
    return [...sessionsCache];
  }

  async getSessionById(id: string): Promise<CouncilSession | null> {
    const sessions = await this.getSessions();
    return sessions.find((s) => s.id === id) ?? null;
  }

  async upsertSession(session: CouncilSession): Promise<void> {
    const sessions = await this.getSessions();
    const idx = sessions.findIndex((s) => s.id === session.id);
    if (idx >= 0) {
      sessions[idx] = session;
    } else {
      sessions.push(session);
    }
    sessionsCache = sessions;
  }

  async getDecisions(): Promise<Decision[]> {
    if (!decisionsCache) {
      decisionsCache = [];
    }
    return [...decisionsCache];
  }

  async getDecisionById(id: string): Promise<Decision | null> {
    const decisions = await this.getDecisions();
    return decisions.find((d) => d.id === id) ?? null;
  }

  async upsertDecision(decision: Decision): Promise<void> {
    const decisions = await this.getDecisions();
    const idx = decisions.findIndex((d) => d.id === decision.id);
    if (idx >= 0) {
      decisions[idx] = decision;
    } else {
      decisions.push(decision);
    }
    decisionsCache = decisions;
  }

  private getDefaultMembers(): CouncilMember[] {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getTime() - 6 * 30 * 24 * 60 * 60 * 1000);
    const sixMonthsLater = new Date(now.getTime() + 6 * 30 * 24 * 60 * 60 * 1000);

    return [
      {
        id: "cm-chair",
        seat: 1,
        role: "chair",
        agentId: "agent-council-chair",
        termStart: sixMonthsAgo,
        electedAt: now,
      },
      {
        id: "cm-eng-head",
        seat: 2,
        role: "division-head",
        divisionId: "engineering",
        agentId: "agent-eng-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-res-head",
        seat: 3,
        role: "division-head",
        divisionId: "research",
        agentId: "agent-res-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-des-head",
        seat: 4,
        role: "division-head",
        divisionId: "design",
        agentId: "agent-des-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-ops-head",
        seat: 5,
        role: "division-head",
        divisionId: "operations",
        agentId: "agent-ops-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-str-head",
        seat: 6,
        role: "division-head",
        divisionId: "strategy",
        agentId: "agent-str-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-gov-head",
        seat: 7,
        role: "division-head",
        divisionId: "governance",
        agentId: "agent-gov-head",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-atlarge-1",
        seat: 8,
        role: "at-large",
        agentId: "agent-atlarge-1",
        termStart: sixMonthsAgo,
        termEnd: sixMonthsLater,
      },
      {
        id: "cm-atlarge-2",
        seat: 9,
        role: "at-large",
        agentId: "agent-atlarge-2",
        termStart: sixMonthsAgo,
        termEnd: sixMonthsLater,
      },
      {
        id: "cm-atlarge-3",
        seat: 10,
        role: "at-large",
        agentId: "agent-atlarge-3",
        termStart: sixMonthsAgo,
        termEnd: sixMonthsLater,
      },
      {
        id: "cm-atlarge-4",
        seat: 11,
        role: "at-large",
        agentId: "agent-atlarge-4",
        termStart: sixMonthsAgo,
        termEnd: sixMonthsLater,
      },
    ];
  }
}

export const councilRepository = new InMemoryCouncilRepository();
