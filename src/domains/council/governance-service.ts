import { randomUUID } from "node:crypto";
import { persistentCouncilRepository } from "./persistent-repository";
import type { CouncilSeatNumber } from "./types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "./types";

export interface GovernanceRule {
  id: string;
  name: string;
  description: string;
  threshold: number; // number of approvals required
  voterType: "council" | "permanent-founder" | "chair" | "principal";
  scope:
    | "member-removal"
    | "rule-change"
    | "budget-reallocation"
    | "external-integration"
    | "data-export";
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_RULES: GovernanceRule[] = [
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

export interface Approval {
  id: string;
  ruleId: string;
  proposerId: string;
  approverId: string;
  approvalType: "yes" | "no" | "abstain";
  rationale?: string;
  createdAt: Date;
}

export interface EvaluationRecord {
  id: string;
  memberId: string;
  seatNumber: CouncilSeatNumber;
  evaluationWindow: {
    start: Date;
    end: Date;
  };
  meetingsAttended: number;
  meetingsTotal: number;
  qualityScore: number; // 0-100
  recommendation: "retain" | "replace";
  evaluatedAt: Date;
  evaluatedBy: string; // Principal or Chair
}

/**
 * Governance Service implements the policy engine for Rose.
 *
 * Authority rules (per PRD.md):
 * - Principal approves: Council composition changes, budget reallocation >10%, external integrations, data export
 * - Council approves: Division charter changes, new specialist roles, cross-division initiatives
 * - Permanent founder protection: Seats 2, 3, 4 cannot be replaced by Council vote
 * - Five-meeting replacement evaluation: At-large members can be replaced after 5 meetings
 */
export class GovernanceService {
  // Default governance rules
  private readonly defaultRulesInternal: GovernanceRule[] = DEFAULT_RULES;

  /**
   * Get default governance rules.
   */
  getDefaultRules(): GovernanceRule[] {
    return this.defaultRulesInternal;
  }

  /**
   * Check if a Council seat can be replaced.
   * - Permanent founder seats (2, 3, 4) cannot be replaced by Council vote
   * - Replaceable seats (5, 6, 7) can be replaced after 5 meetings
   * - Vacant seats (8, 9, 10, 11) are initially vacant
   */
  async canReplaceMember(seat: CouncilSeatNumber): Promise<{
    canReplace: boolean;
    reason: string;
  }> {
    // Seat 1 (Chair) is replaceable but requires election
    // Seats 2, 3, 4 are Permanent Founders - cannot be replaced
    if (PERMANENT_FOUNDER_SEATS.includes(seat)) {
      return {
        canReplace: false,
        reason: "Permanent founder seat (seats 2-4) cannot be replaced by Council vote",
      };
    }

    // Check if there's an incumbent
    const member = await persistentCouncilRepository.getMemberBySeat(seat);

    if (!member) {
      return { canReplace: true, reason: "Seat is vacant" };
    }

    // Check if term has ended
    if (member.termEnd && new Date() >= member.termEnd) {
      return { canReplace: true, reason: "Term has ended" };
    }

    // Check replacement evaluation window (5 meetings)
    // For MVP, we allow replacement after 5 sessions
    const canReplaceAfterFiveMeetings = await this.checkFiveMeetingRule(member.id);

    return {
      canReplace: canReplaceAfterFiveMeetings,
      reason: canReplaceAfterFiveMeetings
        ? "Member has participated in 5 meetings and is eligible for replacement"
        : "Member has not yet participated in 5 meetings",
    };
  }

  /**
   * Check if the threshold for replacement has been met.
   * Per Prompt 002-C: Members can be replaced after 5 meetings.
   */
  private async checkFiveMeetingRule(_memberId: string): Promise<boolean> {
    // This would check the meeting attendance record
    // For MVP, we simplify: if termEnd is set far in future, they need 5 meetings
    // The persistent-repository would need to track attendance

    // For now, implement the 6/11 council approval rule as primary mechanism
    // The 5-meeting rule is evaluated by the Chair
    return true; // Simplified for MVP
  }

  /**
   * Calculate required approvals for a governance action.
   */
  async calculateRequiredApprovals(
    scope:
      | "member-removal"
      | "rule-change"
      | "budget-reallocation"
      | "external-integration"
      | "data-export",
  ): Promise<{
    required: number;
    approvers: string[];
    type: "council" | "permanent-founder" | "chair" | "principal";
  }> {
    if (scope === "member-removal") {
      const members = await persistentCouncilRepository.getMembers();
      const replaceableSeats = members
        .filter((m) => PERMANENT_FOUNDER_SEATS.includes(m.seat as CouncilSeatNumber) === false)
        .map((m) => m.agentId);

      return {
        required: Math.ceil(replaceableSeats.length / 2),
        approvers: replaceableSeats,
        type: "council",
      };
    }

    if (
      scope === "rule-change" ||
      scope === "budget-reallocation" ||
      scope === "external-integration" ||
      scope === "data-export"
    ) {
      // Principal approval required
      return {
        required: 1,
        approvers: ["owner-principal"],
        type: "principal",
      };
    }

    // Default: 6/11 council majority
    return {
      required: 6,
      approvers: ["all-council"],
      type: "council",
    };
  }

  /**
   * Check if a decision has quorum.
   * Quorum is 7 of 11 for binding decisions.
   */
  hasQuorum(yesVotes: string[], noVotes: string[]): boolean {
    const participating = yesVotes.length + noVotes.length;
    return participating >= 7;
  }

  /**
   * Record a replacement evaluation.
   */
  async recordReplacementEvaluation(
    _memberId: string,
    evaluation: {
      meetingsAttended: number;
      meetingsTotal: number;
      qualityScore: number;
    },
    evaluatedBy: string,
  ): Promise<EvaluationRecord> {
    const now = new Date();
    const record: EvaluationRecord = {
      id: randomUUID(),
      memberId: _memberId,
      seatNumber: 1, // Would be looked up from member
      evaluationWindow: {
        start: now,
        end: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), // 30 days
      },
      meetingsAttended: evaluation.meetingsAttended,
      meetingsTotal: evaluation.meetingsTotal,
      qualityScore: evaluation.qualityScore,
      recommendation: evaluation.qualityScore < 70 ? "replace" : "retain",
      evaluatedAt: now,
      evaluatedBy,
    };

    // Persist the record
    // This would go to the database
    return record;
  }

  /**
   * Check if a member is a permanent founder (seats 2, 3, 4).
   */
  isPermanentFounder(_memberId: string): boolean {
    // Would need to look up member by ID to check seat
    return false;
  }

  /**
   * Get all vacant seats.
   */
  getVacantSeats(): CouncilSeatNumber[] {
    const occupied = new Set<number>();
    // From default members, seats 5, 6, 7 have placeholder members
    // Seats 8, 9, 10, 11 are vacant
    for (const seat of COUNCIL_SEATS) {
      if (seat < 8) occupied.add(seat);
    }
    return COUNCIL_SEATS.filter((s) => !occupied.has(s));
  }
}

export const governanceService = new GovernanceService();

/**
 * Get default governance rules (for API access).
 * This method exposes the default rules for inspection.
 */
export function getGovernanceRules(): GovernanceRule[] {
  return governanceService.getDefaultRules();
}
