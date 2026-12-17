// Facade wrapping the focused orchestration modules so existing callers/tests keep working.
export const OWNER_ACTOR_ID = "owner-principal";
export type ActorType = "owner" | "council_member" | "system";
export type { DiscussionState } from "./orchestration-discussions";
export type { ExecutionRecord, RuntimeInvocation } from "./orchestration-executions";

import {
  addMessage,
  assertSenderIsParticipant,
  createCouncilWideConversation,
  createDirectConversation,
  getConversationById,
  getConversationMessages,
  getConversationParticipants,
  getConversationsByOwner,
  getCouncilWideConversations,
  getLastMessage,
  getMemberByAgentId as getMemberByAgentIdImpl,
  getMemberBySeat as getMemberBySeatImpl,
  getOccupiedMembers as getOccupiedMembersImpl,
  getOrCreateDirectConversation,
  getOrCreateDirectConversationByAgentId,
  resolveIdentity,
} from "./orchestration-conversations";
import {
  cancelDiscussion as cancelDiscussionImpl,
  getDiscussionState as getDiscussionStateImpl,
  maybeSetRecoveryFlag as maybeSetRecoveryFlagImpl,
  restartDiscussion as restartDiscussionImpl,
  resumeInterruptedDiscussions as resumeInterruptedDiscussionsImpl,
  startDiscussion as startDiscussionImpl,
  startupRecovery as startupRecoveryImpl,
} from "./orchestration-discussions";
import {
  awaitExecution as awaitExecutionImpl,
  cancelExecution as cancelExecutionImpl,
  clearExecutionStreamIfEmpty as clearExecutionStreamIfEmptyImpl,
  clearExecutionStream as clearExecutionStreamImpl,
  dispatchResponse,
  getAllExecutions,
  getExecutionById as getExecutionByIdImpl,
  getExecutionHistory as getExecutionHistoryImpl,
  getExecutionLastChunkIndex as getExecutionLastChunkIndexImpl,
  getExecutionTerminalState as getExecutionTerminalStateImpl,
  setInjectedDefaultTimeoutMs,
  setInjectedRuntime,
  startExecutionFromMessage as startExecutionFromMessageImpl,
  startStreamingExecution as startStreamingExecutionImpl,
  subscribeToExecutionStream as subscribeToExecutionStreamImpl,
} from "./orchestration-executions";

export interface OrchestrationConfig {
  maxTurns: number;
  maxConcurrentExecutions: number;
  defaultTimeoutMs: number;
  maxContextMessages: number;
}

export const DEFAULT_ORCHESTRATION_CONFIG: OrchestrationConfig = {
  maxTurns: 20,
  maxConcurrentExecutions: 3,
  defaultTimeoutMs: 120000,
  maxContextMessages: 50,
};

export class CouncilOrchestrationEngine {
  constructor(
    _config: Partial<OrchestrationConfig> = {},
    _runtime: import("./runtime/claude-code-adapter").ClaudeCodeRuntimeAdapter = undefined as unknown as import("./runtime/claude-code-adapter").ClaudeCodeRuntimeAdapter,
  ) {
    if (_runtime) setInjectedRuntime(_runtime);
    if (_config.defaultTimeoutMs) setInjectedDefaultTimeoutMs(_config.defaultTimeoutMs);
  }

  addMessage = addMessage;
  assertSenderIsParticipant = assertSenderIsParticipant;
  cancelExecution = cancelExecutionImpl;
  clearExecutionStream = clearExecutionStreamImpl;
  clearExecutionStreamIfEmpty = clearExecutionStreamIfEmptyImpl;
  createCouncilWideConversation = createCouncilWideConversation;
  createDirectConversation = createDirectConversation;
  getAllExecutions = getAllExecutions;
  getConversationById = getConversationById;
  getConversationMessages = getConversationMessages;
  getConversationParticipants = getConversationParticipants;
  getConversationsByOwner = getConversationsByOwner;
  getCouncilWideConversations = getCouncilWideConversations;
  getDiscussionState = getDiscussionStateImpl;
  getExecutionById = getExecutionByIdImpl;
  getExecutionHistory = getExecutionHistoryImpl;
  getExecutionLastChunkIndex = getExecutionLastChunkIndexImpl;
  getExecutionTerminalState = getExecutionTerminalStateImpl;
  getLastMessage = getLastMessage;
  getMemberByAgentId = getMemberByAgentIdImpl;
  getMemberBySeat = getMemberBySeatImpl;
  getOccupiedMembers = getOccupiedMembersImpl;
  getOrCreateDirectConversation = getOrCreateDirectConversation;
  getOrCreateDirectConversationByAgentId = getOrCreateDirectConversationByAgentId;
  resolveIdentity = resolveIdentity;
  startDiscussion = startDiscussionImpl;
  startExecutionFromMessage = startExecutionFromMessageImpl;
  startStreamingExecution = startStreamingExecutionImpl;
  subscribeToExecutionStream = subscribeToExecutionStreamImpl;
  cancelDiscussion = cancelDiscussionImpl;
  dispatchResponse = dispatchResponse;
  restartDiscussion = restartDiscussionImpl;
  resumeInterruptedDiscussions = resumeInterruptedDiscussionsImpl;
  startupRecovery = startupRecoveryImpl;
  maybeSetRecoveryFlag = maybeSetRecoveryFlagImpl;
  awaitExecution = awaitExecutionImpl;
}

export const orchestrationEngine = new CouncilOrchestrationEngine();
