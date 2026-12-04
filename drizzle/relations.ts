import { relations } from "drizzle-orm/relations";
import {
  agendaItems,
  conversationParticipants,
  conversations,
  councilMembers,
  councilSessions,
  decisions,
  discussions,
  dissents,
  executions,
  governanceProposals,
  governanceVotes,
  memberEvaluations,
  messages,
  proposals,
  votes,
} from "./schema";

export const agendaItemsRelations = relations(agendaItems, ({ one, many }) => ({
  councilMember: one(councilMembers, {
    fields: [agendaItems.proposerId],
    references: [councilMembers.id],
  }),
  councilSession: one(councilSessions, {
    fields: [agendaItems.sessionId],
    references: [councilSessions.id],
  }),
  proposals: many(proposals),
}));

export const councilMembersRelations = relations(councilMembers, ({ many }) => ({
  agendaItems: many(agendaItems),
  decisions: many(decisions),
  dissents: many(dissents),
  executions: many(executions),
  proposals: many(proposals),
  votes: many(votes),
  memberEvaluations: many(memberEvaluations),
}));

export const councilSessionsRelations = relations(councilSessions, ({ many }) => ({
  agendaItems: many(agendaItems),
  decisions: many(decisions),
  proposals: many(proposals),
}));

export const decisionsRelations = relations(decisions, ({ one, many }) => ({
  councilMember: one(councilMembers, {
    fields: [decisions.proposerId],
    references: [councilMembers.id],
  }),
  proposal: one(proposals, {
    fields: [decisions.proposalId],
    references: [proposals.id],
  }),
  councilSession: one(councilSessions, {
    fields: [decisions.sessionId],
    references: [councilSessions.id],
  }),
  dissents: many(dissents),
}));

export const proposalsRelations = relations(proposals, ({ one, many }) => ({
  decisions: many(decisions),
  councilMember: one(councilMembers, {
    fields: [proposals.proposerId],
    references: [councilMembers.id],
  }),
  agendaItem: one(agendaItems, {
    fields: [proposals.agendaItemId],
    references: [agendaItems.id],
  }),
  councilSession: one(councilSessions, {
    fields: [proposals.sessionId],
    references: [councilSessions.id],
  }),
  votes: many(votes),
}));

export const dissentsRelations = relations(dissents, ({ one }) => ({
  councilMember: one(councilMembers, {
    fields: [dissents.memberId],
    references: [councilMembers.id],
  }),
  decision: one(decisions, {
    fields: [dissents.decisionId],
    references: [decisions.id],
  }),
}));

export const executionsRelations = relations(executions, ({ one }) => ({
  message_outputMessageId: one(messages, {
    fields: [executions.outputMessageId],
    references: [messages.id],
    relationName: "executions_outputMessageId_messages_id",
  }),
  message_triggeringMessageId: one(messages, {
    fields: [executions.triggeringMessageId],
    references: [messages.id],
    relationName: "executions_triggeringMessageId_messages_id",
  }),
  councilMember: one(councilMembers, {
    fields: [executions.memberId],
    references: [councilMembers.id],
  }),
  conversation: one(conversations, {
    fields: [executions.conversationId],
    references: [conversations.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  executions_outputMessageId: many(executions, {
    relationName: "executions_outputMessageId_messages_id",
  }),
  executions_triggeringMessageId: many(executions, {
    relationName: "executions_triggeringMessageId_messages_id",
  }),
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  discussions: many(discussions),
}));

export const conversationsRelations = relations(conversations, ({ many }) => ({
  executions: many(executions),
  messages: many(messages),
  conversationParticipants: many(conversationParticipants),
  discussions: many(discussions),
}));

export const votesRelations = relations(votes, ({ one }) => ({
  councilMember: one(councilMembers, {
    fields: [votes.memberId],
    references: [councilMembers.id],
  }),
  proposal: one(proposals, {
    fields: [votes.proposalId],
    references: [proposals.id],
  }),
}));

export const conversationParticipantsRelations = relations(conversationParticipants, ({ one }) => ({
  conversation: one(conversations, {
    fields: [conversationParticipants.conversationId],
    references: [conversations.id],
  }),
}));

export const discussionsRelations = relations(discussions, ({ one }) => ({
  message: one(messages, {
    fields: [discussions.lastMessageId],
    references: [messages.id],
  }),
  conversation: one(conversations, {
    fields: [discussions.conversationId],
    references: [conversations.id],
  }),
}));

export const memberEvaluationsRelations = relations(memberEvaluations, ({ one }) => ({
  councilMember: one(councilMembers, {
    fields: [memberEvaluations.memberId],
    references: [councilMembers.id],
  }),
}));

export const governanceVotesRelations = relations(governanceVotes, ({ one }) => ({
  governanceProposal: one(governanceProposals, {
    fields: [governanceVotes.proposalId],
    references: [governanceProposals.id],
  }),
}));

export const governanceProposalsRelations = relations(governanceProposals, ({ many }) => ({
  governanceVotes: many(governanceVotes),
}));
