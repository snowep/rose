// Facade re-exporting focused governance modules so existing callers/tests keep working.
import {
  acceptCandidate,
  appointCandidate,
  castVote,
  createCandidate,
  createCandidateProposal,
  createProposal,
  evaluateCandidate,
  evaluateProposal,
  getCandidate,
  getProposal,
  getVacantSeats,
  isPermanentFounder,
  listCandidates,
  listProposals,
  rejectCandidate,
  withdrawCandidate,
} from "./governance-candidates";
import {
  getFounderMembers,
  getMemberByAgentId,
  getMemberById,
  getMemberBySeat,
  getOccupiedMembers,
} from "./governance-queries";
import type { GovernanceRule } from "./governance-rules";
import {
  calculateRequiredApprovals,
  canReplaceMember,
  checkFiveMeetingRule,
  getDefaultRules,
  getEvaluationsForSeat,
  hasQuorum,
  recordReplacementEvaluation,
} from "./governance-rules";
export type { ProposalInput, VoteInput } from "./governance-candidates";
export type { EvaluationRecord } from "./governance-rules";

export function getGovernanceRules(): GovernanceRule[] {
  return getDefaultRules();
}

// Singleton facade so existing callers can keep using governanceService.method().
export const governanceService = {
  getGovernanceRules,
  getDefaultRules,
  calculateRequiredApprovals,
  canReplaceMember,
  checkFiveMeetingRule,
  hasQuorum,
  createProposal,
  castVote,
  evaluateProposal,
  getProposal,
  listProposals,
  createCandidateProposal,
  acceptCandidate,
  appointCandidate,
  createCandidate,
  evaluateCandidate,
  rejectCandidate,
  withdrawCandidate,
  getCandidate,
  listCandidates,
  recordReplacementEvaluation,
  getEvaluationsForSeat,
  isPermanentFounder,
  getVacantSeats,
  getFounderMembers,
  getMemberByAgentId,
  getMemberById,
  getMemberBySeat,
  getOccupiedMembers,
};

export {
  acceptCandidate,
  appointCandidate,
  castVote,
  createCandidate,
  createCandidateProposal,
  createProposal,
  evaluateCandidate,
  evaluateProposal,
  getCandidate,
  getProposal,
  getVacantSeats,
  isPermanentFounder,
  listCandidates,
  listProposals,
  rejectCandidate,
  withdrawCandidate,
} from "./governance-candidates";
export {
  getFounderMembers,
  getMemberByAgentId,
  getMemberById,
  getMemberBySeat,
  getOccupiedMembers,
} from "./governance-queries";
export {
  calculateRequiredApprovals,
  canReplaceMember,
  checkFiveMeetingRule,
  getDefaultRules,
  getEvaluationsForSeat,
  hasQuorum,
  recordReplacementEvaluation,
} from "./governance-rules";
