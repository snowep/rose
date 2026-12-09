import { db } from "@/db";
import { councilSessions, memberEvaluations, proposals, votes } from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  COUNCIL_APPROVALS_REQUIRED,
  COUNCIL_QUORUM,
  FIVE_MEETING_WINDOW,
  FOUNDER_APPROVALS_REQUIRED,
  isPermanentFounderSeat,
} from "./constants";
import {
  getFounderMembers,
  getMemberById,
  getMemberBySeat,
  getOccupiedMembers,
} from "./governance-queries";
import type { CouncilSeatNumber } from "./types";

export interface GovernanceRule {
  id: string;
  name: string;
  description: string;
  threshold: number;
  voterType: "council" | "permanent-founder" | "principal";
  scope:
    | "member-removal"
    | "rule-change"
    | "budget-reallocation"
    | "external-integration"
    | "data-export";
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_RULES: GovernanceRule[] = [
  {
    id: "rule-principal-approval",
    name: "Principal Approval Required",
    description: "Actions requiring Principal approval",
    threshold: 1,
    voterType: "principal",
    scope: "member-removal",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "rule-council-majority",
    name: "Council Majority Vote",
    description: "Standard council decisions requiring 6/11 votes",
    threshold: 6,
    voterType: "council",
    scope: "rule-change",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export function getDefaultRules(): GovernanceRule[] {
  return DEFAULT_RULES;
}

export async function calculateRequiredApprovals(
  scope:
    | "member-removal"
    | "rule-change"
    | "budget-reallocation"
    | "external-integration"
    | "data-export"
    | "candidate-appointment",
): Promise<{
  required: number;
  approvers: string[];
  type: "council" | "permanent-founder" | "principal";
}> {
  if (scope === "member-removal") {
    const members = await getOccupiedMembers();
    return {
      required: COUNCIL_APPROVALS_REQUIRED,
      approvers: members.map((m) => m.agentId),
      type: "council",
    };
  }

  if (scope === "candidate-appointment") {
    const founders = await getFounderMembers();
    return {
      required: FOUNDER_APPROVALS_REQUIRED,
      approvers: founders.map((f) => f.agentId),
      type: "permanent-founder",
    };
  }

  if (
    scope === "rule-change" ||
    scope === "budget-reallocation" ||
    scope === "external-integration" ||
    scope === "data-export"
  ) {
    return {
      required: 1,
      approvers: ["owner-principal"],
      type: "principal",
    };
  }

  return {
    required: COUNCIL_APPROVALS_REQUIRED,
    approvers: ["all-council"],
    type: "council",
  };
}

export function hasQuorum(yesVotes: string[], noVotes: string[]): boolean {
  const participating = yesVotes.length + noVotes.length;
  return participating >= COUNCIL_QUORUM;
}

export async function canReplaceMember(seat: CouncilSeatNumber): Promise<{
  canReplace: boolean;
  reason: string;
}> {
  if (isPermanentFounderSeat(seat)) {
    return {
      canReplace: false,
      reason: "Permanent founder seat (seats 1-4) cannot be replaced by Council vote",
    };
  }

  const member = await getMemberBySeat(seat);
  if (!member) {
    return { canReplace: true, reason: "Seat is vacant" };
  }

  if (member.termEnd && new Date() >= member.termEnd) {
    return { canReplace: true, reason: "Term has ended" };
  }

  const { eligible, lowestVoteCount, meetingsIncluded } = await checkFiveMeetingRule(member.id);

  return {
    canReplace: eligible,
    reason: eligible
      ? `Member's lowest vote count across ${meetingsIncluded} meetings is ${lowestVoteCount}; eligible for replacement`
      : `Member has not completed ${FIVE_MEETING_WINDOW} meetings or lowest vote count not yet determined`,
  };
}

export interface FiveMeetingResult {
  eligible: boolean;
  lowestVoteCount: number;
  meetingsIncluded: number;
  meetingIds: string[];
  meetingsExcluded: number;
}

export async function checkFiveMeetingRule(memberId: string): Promise<FiveMeetingResult> {
  const member = await getMemberById(memberId);
  if (!member) {
    throw new Error(`Member ${memberId} not found`);
  }

  const completedSessions = await db
    .select({ id: councilSessions.id, closedAt: councilSessions.closedAt })
    .from(councilSessions)
    .where(
      and(
        eq(councilSessions.status, "closed"),
        eq(councilSessions.type, "ordinary"),
        eq(councilSessions.quorumAchieved, true),
      ),
    )
    .orderBy(desc(councilSessions.closedAt))
    .limit(FIVE_MEETING_WINDOW);

  if (completedSessions.length === 0) {
    return {
      eligible: false,
      lowestVoteCount: 0,
      meetingsIncluded: 0,
      meetingIds: [],
      meetingsExcluded: 0,
    };
  }

  const meetingIds = completedSessions.map((s) => s.id);

  const voteCounts: number[] = [];
  let meetingsExcluded = 0;

  for (const meetingId of meetingIds) {
    const memberVotes = await db
      .select({ vote: votes.vote })
      .from(votes)
      .innerJoin(proposals, eq(votes.proposalId, proposals.id))
      .where(
        and(
          eq(proposals.sessionId, meetingId),
          eq(votes.memberId, memberId),
          inArray(votes.vote, ["yes", "no"]),
        ),
      );

    if (memberVotes.length > 0) {
      voteCounts.push(memberVotes.length);
    } else {
      meetingsExcluded++;
    }
  }

  if (voteCounts.length < FIVE_MEETING_WINDOW) {
    return {
      eligible: false,
      lowestVoteCount: voteCounts.length > 0 ? Math.min(...voteCounts) : 0,
      meetingsIncluded: voteCounts.length,
      meetingIds,
      meetingsExcluded,
    };
  }

  const lowestVoteCount = Math.min(...voteCounts);
  const eligible = lowestVoteCount > 0;

  return {
    eligible,
    lowestVoteCount,
    meetingsIncluded: voteCounts.length,
    meetingIds,
    meetingsExcluded,
  };
}

export interface EvaluationRecord {
  id: string;
  memberId: string;
  seatNumber: CouncilSeatNumber;
  lowestVoteCount: number;
  meetingIds: string[];
  meetingsExcluded: number;
  recommendation: "retain" | "replace";
  evaluatedAt: Date;
  evaluatedBy: string;
}

export async function recordReplacementEvaluation(
  memberId: string,
  evaluation: {
    lowestVoteCount: number;
    meetingIds: string[];
    meetingsExcluded: number;
  },
  evaluatedBy: string,
): Promise<EvaluationRecord> {
  const member = await getMemberById(memberId);
  if (!member) {
    throw new Error(`Member ${memberId} not found`);
  }

  const now = new Date();
  const record = {
    id: randomUUID(),
    memberId: member.id,
    seatNumber: member.seat,
    lowestVoteCount: evaluation.lowestVoteCount,
    meetingIds: evaluation.meetingIds,
    meetingsExcluded: evaluation.meetingsExcluded,
    recommendation: evaluation.lowestVoteCount === 0 ? ("replace" as const) : ("retain" as const),
    evaluatedBy,
    createdAt: now,
  };

  await db.insert(memberEvaluations).values(record);

  return {
    id: record.id,
    memberId: member.id,
    seatNumber: member.seat as CouncilSeatNumber,
    lowestVoteCount: record.lowestVoteCount,
    meetingIds: record.meetingIds as string[],
    meetingsExcluded: record.meetingsExcluded ?? 0,
    recommendation: record.recommendation,
    evaluatedAt: now,
    evaluatedBy,
  };
}

export async function getEvaluationsForSeat(
  seat: CouncilSeatNumber,
): Promise<(typeof memberEvaluations.$inferSelect)[]> {
  const member = await getMemberBySeat(seat);
  if (!member) return [];
  return db
    .select()
    .from(memberEvaluations)
    .where(eq(memberEvaluations.memberId, member.id))
    .orderBy(desc(memberEvaluations.createdAt));
}

export function getVacantSeats(): Promise<CouncilSeatNumber[]> {
  return new Promise((resolve) => {
    void resolve([]);
  });
}
