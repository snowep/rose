import type {
  CouncilMember,
  CouncilRepository,
  CouncilSeatNumber,
  CouncilSession,
  Decision,
} from "./types";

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

    // Council structure: 4 equal permanent founders (seats 1-4), 3 replaceable
    // members (seats 5-7), 4 vacant seats (8-11). Division Heads are NOT
    // Council members. Test fixture only — production uses the persistent
    // repository.
    return [
      {
        id: "cm-steve-jobs",
        seat: 1,
        role: "permanent-founder",
        agentId: "agent-steve-jobs",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-virgil-abloh",
        seat: 2,
        role: "permanent-founder",
        agentId: "agent-virgil-abloh",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-shawn-stussy",
        seat: 3,
        role: "permanent-founder",
        agentId: "agent-shawn-stussy",
        termStart: sixMonthsAgo,
      },
      {
        id: "cm-kwon-jiyong",
        seat: 4,
        role: "permanent-founder",
        agentId: "agent-kwon-ji-yong",
        termStart: sixMonthsAgo,
      },
      // Seats 5, 6, 7 are Replaceable at-large members with placeholder identities
      {
        id: "cm-atlarge-5",
        seat: 5,
        role: "at-large",
        agentId: "agent-atlarge-5",
        termStart: sixMonthsAgo,
        termEnd: new Date("2100-01-01"), // Placeholder with distant term end
      },
      {
        id: "cm-atlarge-6",
        seat: 6,
        role: "at-large",
        agentId: "agent-atlarge-6",
        termStart: sixMonthsAgo,
        termEnd: new Date("2100-01-01"),
      },
      {
        id: "cm-atlarge-7",
        seat: 7,
        role: "at-large",
        agentId: "agent-atlarge-7",
        termStart: sixMonthsAgo,
        termEnd: new Date("2100-01-01"),
      },
      // Seats 8, 9, 10, 11 are vacant - no members
    ];
  }
}

export const councilRepository = new InMemoryCouncilRepository();
