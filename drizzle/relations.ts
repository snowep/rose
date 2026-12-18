import { relations } from "drizzle-orm/relations";
import { conversations, messages, conversationParticipants, governanceProposals, governanceVotes, candidates, appointmentAudit, councilSessions, discussions, executions, councilMembers, memberEvaluations, agendaItems, proposals, decisions, dissents, votes, councilSeats } from "./schema";

export const messagesRelations = relations(messages, ({one, many}) => ({
	conversation: one(conversations, {
		fields: [messages.conversationId],
		references: [conversations.id]
	}),
	discussions: many(discussions),
	executions_outputMessageId: many(executions, {
		relationName: "executions_outputMessageId_messages_id"
	}),
	executions_triggeringMessageId: many(executions, {
		relationName: "executions_triggeringMessageId_messages_id"
	}),
}));

export const conversationsRelations = relations(conversations, ({many}) => ({
	messages: many(messages),
	conversationParticipants: many(conversationParticipants),
	councilSessions: many(councilSessions),
	discussions: many(discussions),
	executions: many(executions),
}));

export const conversationParticipantsRelations = relations(conversationParticipants, ({one}) => ({
	conversation: one(conversations, {
		fields: [conversationParticipants.conversationId],
		references: [conversations.id]
	}),
}));

export const governanceVotesRelations = relations(governanceVotes, ({one}) => ({
	governanceProposal: one(governanceProposals, {
		fields: [governanceVotes.proposalId],
		references: [governanceProposals.id]
	}),
}));

export const governanceProposalsRelations = relations(governanceProposals, ({many}) => ({
	governanceVotes: many(governanceVotes),
}));

export const appointmentAuditRelations = relations(appointmentAudit, ({one}) => ({
	candidate: one(candidates, {
		fields: [appointmentAudit.candidateId],
		references: [candidates.id]
	}),
}));

export const candidatesRelations = relations(candidates, ({one, many}) => ({
	appointmentAudits: many(appointmentAudit),
	councilSeat: one(councilSeats, {
		fields: [candidates.proposedSeat],
		references: [councilSeats.seat]
	}),
}));

export const councilSessionsRelations = relations(councilSessions, ({one, many}) => ({
	conversation: one(conversations, {
		fields: [councilSessions.conversationId],
		references: [conversations.id]
	}),
	agendaItems: many(agendaItems),
	decisions: many(decisions),
	proposals: many(proposals),
}));

export const discussionsRelations = relations(discussions, ({one}) => ({
	message: one(messages, {
		fields: [discussions.lastMessageId],
		references: [messages.id]
	}),
	conversation: one(conversations, {
		fields: [discussions.conversationId],
		references: [conversations.id]
	}),
}));

export const executionsRelations = relations(executions, ({one}) => ({
	message_outputMessageId: one(messages, {
		fields: [executions.outputMessageId],
		references: [messages.id],
		relationName: "executions_outputMessageId_messages_id"
	}),
	message_triggeringMessageId: one(messages, {
		fields: [executions.triggeringMessageId],
		references: [messages.id],
		relationName: "executions_triggeringMessageId_messages_id"
	}),
	councilMember: one(councilMembers, {
		fields: [executions.memberId],
		references: [councilMembers.id]
	}),
	conversation: one(conversations, {
		fields: [executions.conversationId],
		references: [conversations.id]
	}),
}));

export const councilMembersRelations = relations(councilMembers, ({one, many}) => ({
	executions: many(executions),
	memberEvaluations: many(memberEvaluations),
	councilSeat: one(councilSeats, {
		fields: [councilMembers.seat],
		references: [councilSeats.seat]
	}),
}));

export const memberEvaluationsRelations = relations(memberEvaluations, ({one}) => ({
	councilMember: one(councilMembers, {
		fields: [memberEvaluations.memberId],
		references: [councilMembers.id]
	}),
}));

export const agendaItemsRelations = relations(agendaItems, ({one, many}) => ({
	councilSession: one(councilSessions, {
		fields: [agendaItems.sessionId],
		references: [councilSessions.id]
	}),
	proposals: many(proposals),
}));

export const decisionsRelations = relations(decisions, ({one, many}) => ({
	proposal: one(proposals, {
		fields: [decisions.proposalId],
		references: [proposals.id]
	}),
	councilSession: one(councilSessions, {
		fields: [decisions.sessionId],
		references: [councilSessions.id]
	}),
	dissents: many(dissents),
}));

export const proposalsRelations = relations(proposals, ({one, many}) => ({
	decisions: many(decisions),
	agendaItem: one(agendaItems, {
		fields: [proposals.agendaItemId],
		references: [agendaItems.id]
	}),
	councilSession: one(councilSessions, {
		fields: [proposals.sessionId],
		references: [councilSessions.id]
	}),
	votes: many(votes),
}));

export const dissentsRelations = relations(dissents, ({one}) => ({
	decision: one(decisions, {
		fields: [dissents.decisionId],
		references: [decisions.id]
	}),
}));

export const votesRelations = relations(votes, ({one}) => ({
	proposal: one(proposals, {
		fields: [votes.proposalId],
		references: [proposals.id]
	}),
}));

export const councilSeatsRelations = relations(councilSeats, ({many}) => ({
	candidates: many(candidates),
	councilMembers: many(councilMembers),
}));