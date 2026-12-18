import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const councilMembers = sqliteTable(
  "council_members",
  {
    id: text("id").primaryKey(),
    seat: integer("seat")
      .notNull()
      .references(() => councilSeats.seat, { onDelete: "restrict" }),
    role: text("role", { enum: ["permanent-founder", "at-large"] }).notNull(),
    agentId: text("agent_id").notNull(),
    termStart: integer("term_start", { mode: "timestamp" }).notNull(),
    termEnd: integer("term_end", { mode: "timestamp" }),
    electedAt: integer("elected_at", { mode: "timestamp" }),
    /** Active membership state: false when seat is vacant or member removed. */
    active: integer("active", { mode: "boolean" }).default(true).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    agentIdIdx: index("council_members_agent_id_idx").on(table.agentId),
    /** Partial unique index: only one active member per seat. Allows multiple inactive historical records for the same seat. */
    activeSeatIdx: uniqueIndex("council_members_active_seat_idx")
      .on(table.seat)
      .where(sql`active = 1`),
    roleCheck: check(
      "council_members_role_check",
      sql`${table.role} IN ('permanent-founder', 'at-large')`,
    ),
  }),
);

export const councilSeats = sqliteTable(
  "council_seats",
  {
    seat: integer("seat").primaryKey(),
    isPermanent: integer("is_permanent", { mode: "boolean" }).notNull(),
    role: text("role", { enum: ["permanent-founder", "at-large"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    isPermanentIdx: index("council_seats_is_permanent_idx").on(table.isPermanent),
  }),
);

export const conversations = sqliteTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    type: text("type", { enum: ["direct", "council-wide"] }).notNull(),
    title: text("title"),
    ownerId: text("owner_id").notNull(),
    status: text("status", { enum: ["active", "closed", "archived"] })
      .default("active")
      .notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    closedAt: integer("closed_at", { mode: "timestamp" }),
  },
  (table) => ({
    ownerIdx: index("conversations_owner_idx").on(table.ownerId),
    statusIdx: index("conversations_status_idx").on(table.status),
  }),
);

export const conversationParticipants = sqliteTable(
  "conversation_participants",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    actorType: text("actor_type", { enum: ["owner", "council_member", "system"] }).notNull(),
    actorId: text("actor_id").notNull(),
    joinedAt: integer("joined_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    leftAt: integer("left_at", { mode: "timestamp" }),
  },
  (table) => ({
    convIdx: index("conversation_participants_conversation_idx").on(table.conversationId),
    actorIdx: index("conversation_participants_actor_idx").on(table.actorId),
    uniqueParticipant: uniqueIndex("conversation_participants_unique_idx").on(
      table.conversationId,
      table.actorType,
      table.actorId,
    ),
  }),
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: text("sender_id").notNull(),
    senderType: text("sender_type", { enum: ["owner", "council_member", "system"] }).notNull(),
    content: text("content").notNull(),
    messageType: text("message_type", { enum: ["text", "system", "execution"] })
      .default("text")
      .notNull(),
    metadata: text("metadata", { mode: "json" }),
    replyToId: text("reply_to_id"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    convIdx: index("messages_conversation_idx").on(table.conversationId),
    senderIdx: index("messages_sender_idx").on(table.senderId),
    createdAtIdx: index("messages_created_at_idx").on(table.createdAt),
    replyIdx: index("messages_reply_to_idx").on(table.replyToId),
  }),
);

export const executions = sqliteTable(
  "executions",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    triggeringMessageId: text("triggering_message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["queued", "running", "completed", "failed", "cancelled"],
    })
      .default("queued")
      .notNull(),
    inputContext: text("input_context", { mode: "json" }),
    outputMessageId: text("output_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    errorMessage: text("error_message"),
    /** Structured error category (unavailable | auth | permission | timeout | execution | cancelled | identity). Replaces parsing error_message. */
    errorType: text("error_type"),
    startedAt: integer("started_at", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    durationMs: integer("duration_ms"),
    retryCount: integer("retry_count").default(0).notNull(),
    maxRetries: integer("max_retries").default(3).notNull(),
    timeoutMs: integer("timeout_ms").default(120000).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    convIdx: index("executions_conversation_idx").on(table.conversationId),
    memberIdx: index("executions_member_idx").on(table.memberId),
    statusIdx: index("executions_status_idx").on(table.status),
    triggerIdx: index("executions_trigger_idx").on(table.triggeringMessageId),
    /** Prevents concurrent duplicate dispatch for the same member + triggering message. Only active executions are unique; terminal rows (failed/completed/cancelled) may be retried. */
    uniqueMemberTriggerIdx: uniqueIndex("executions_unique_member_trigger_idx")
      .on(table.memberId, table.triggeringMessageId)
      .where(sql`status IN ('queued', 'running')`),
  }),
);

export const councilSessions = sqliteTable(
  "council_sessions",
  {
    id: text("id").primaryKey(),
    type: text("type", {
      enum: ["initial-founder-seating", "ordinary"],
    })
      .default("ordinary")
      .notNull(),
    convenedBy: text("convened_by", { enum: ["principal"] }).notNull(),
    convenedAt: integer("convened_at", { mode: "timestamp" }).notNull(),
    closedAt: integer("closed_at", { mode: "timestamp" }),
    status: text("status", {
      enum: ["scheduled", "active", "closed", "cancelled"],
    })
      .default("scheduled")
      .notNull(),
    quorum: integer("quorum").default(6).notNull(),
    quorumAchieved: integer("quorum_achieved", { mode: "boolean" }).default(false).notNull(),
    conversationId: text("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
      onUpdate: "no action",
    }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    statusIdx: index("council_sessions_status_idx").on(table.status),
    typeIdx: index("council_sessions_type_idx").on(table.type),
    convIdx: index("council_sessions_conversation_idx").on(table.conversationId),
  }),
);

export const agendaItems = sqliteTable(
  "agenda_items",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    proposerId: text("proposer_id").notNull(),
    status: text("status", {
      enum: ["pending", "discussing", "voting", "decided", "tabled"],
    })
      .default("pending")
      .notNull(),
    order: integer("order").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    sessionIdx: index("agenda_items_session_idx").on(table.sessionId),
    orderIdx: index("agenda_items_order_idx").on(table.order),
  }),
);

export const proposals = sqliteTable(
  "proposals",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    agendaItemId: text("agenda_item_id")
      .notNull()
      .references(() => agendaItems.id, { onDelete: "cascade" }),
    motion: text("motion").notNull(),
    proposerId: text("proposer_id").notNull(),
    status: text("status", { enum: ["pending", "voting", "decided", "tabled"] })
      .default("pending")
      .notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    sessionIdx: index("proposals_session_idx").on(table.sessionId),
    agendaIdx: index("proposals_agenda_idx").on(table.agendaItemId),
  }),
);

export const votes = sqliteTable(
  "votes",
  {
    id: text("id").primaryKey(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposals.id, { onDelete: "cascade" }),
    memberId: text("member_id").notNull(),
    vote: text("vote", { enum: ["yes", "no", "abstain"] }).notNull(),
    rationale: text("rationale"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    proposalIdx: index("votes_proposal_idx").on(table.proposalId),
    memberIdx: index("votes_member_idx").on(table.memberId),
    uniqueVote: uniqueIndex("votes_unique_idx").on(table.proposalId, table.memberId),
  }),
);

export const decisions = sqliteTable(
  "decisions",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposals.id, { onDelete: "cascade" }),
    motion: text("motion").notNull(),
    proposerId: text("proposer_id").notNull(),
    outcome: text("outcome", { enum: ["passed", "failed", "tabled"] }).notNull(),
    yesCount: integer("yes_count").notNull(),
    noCount: integer("no_count").notNull(),
    abstainCount: integer("abstain_count").notNull(),
    absentCount: integer("absent_count").notNull(),
    quorumMet: integer("quorum_met", { mode: "boolean" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    implementedAt: integer("implemented_at", { mode: "timestamp" }),
  },
  (table) => ({
    sessionIdx: index("decisions_session_idx").on(table.sessionId),
    proposalIdx: index("decisions_proposal_idx").on(table.proposalId),
  }),
);

export const dissents = sqliteTable(
  "dissents",
  {
    id: text("id").primaryKey(),
    decisionId: text("decision_id")
      .notNull()
      .references(() => decisions.id, { onDelete: "cascade" }),
    memberId: text("member_id").notNull(),
    rationale: text("rationale").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    decisionIdx: index("dissents_decision_idx").on(table.decisionId),
  }),
);

export const discussions = sqliteTable(
  "discussions",
  {
    conversationId: text("conversation_id")
      .primaryKey()
      .references(() => conversations.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["pending", "running", "completed", "cancelled", "failed"],
    })
      .default("pending")
      .notNull(),
    currentTurn: integer("current_turn").default(0).notNull(),
    maxTurns: integer("max_turns").default(20).notNull(),
    participantActorIds: text("participant_actor_ids", { mode: "json" }).notNull(),
    currentSpeakerIndex: integer("current_speaker_index").default(0).notNull(),
    lastMessageId: text("last_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    startedAt: integer("started_at", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    failureReason: text("failure_reason"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    statusIdx: index("discussions_status_idx").on(table.status),
  }),
);

export const memberEvaluations = sqliteTable(
  "member_evaluations",
  {
    id: text("id").primaryKey(),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    seatNumber: integer("seat_number").notNull(),
    /** Lowest vote count the member cast across the five-meeting window. */
    lowestVoteCount: integer("lowest_vote_count").notNull(),
    /** Conversation ids of the meetings included in the evaluation window. */
    meetingIds: text("meeting_ids", { mode: "json" }).notNull(),
    /** Meetings completed but excluded because the member had no execution. */
    meetingsExcluded: integer("meetings_excluded").default(0).notNull(),
    recommendation: text("recommendation", { enum: ["retain", "replace"] }).notNull(),
    evaluatedBy: text("evaluated_by").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    // Legacy columns to preserve historical evaluation data
    legacyMeetingsAttended: integer("legacy_meetings_attended"),
    legacyMeetingsTotal: integer("legacy_meetings_total"),
    legacyQualityScore: integer("legacy_quality_score"),
  },
  (table) => ({
    memberIdx: index("member_evaluations_member_idx").on(table.memberId),
  }),
);

export const governanceProposals = sqliteTable(
  "governance_proposals",
  {
    id: text("id").primaryKey(),
    scope: text("scope", {
      enum: [
        "member-removal",
        "rule-change",
        "budget-reallocation",
        "external-integration",
        "data-export",
        "candidate-appointment",
      ],
    }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    /** Structured removal target: seat number for member-removal proposals, else null. */
    targetSeat: integer("target_seat"),
    /** Structured removal target: database member id for member-removal proposals, else null. */
    targetMemberId: text("target_member_id"),
    proposerId: text("proposer_id").notNull(),
    requiredApprovals: integer("required_approvals").notNull(),
    voterType: text("voter_type", {
      enum: ["council", "permanent-founder", "principal"],
    }).notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .default("pending")
      .notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    decidedAt: integer("decided_at", { mode: "timestamp" }),
  },
  (table) => ({
    statusIdx: index("governance_proposals_status_idx").on(table.status),
  }),
);

export const governanceVotes = sqliteTable(
  "governance_votes",
  {
    id: text("id").primaryKey(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => governanceProposals.id, { onDelete: "cascade" }),
    voterType: text("voter_type", { enum: ["owner", "council_member", "system"] }).notNull(),
    voterId: text("voter_id").notNull(),
    vote: text("vote", { enum: ["yes", "no", "abstain"] }).notNull(),
    rationale: text("rationale"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    proposalIdx: index("governance_votes_proposal_idx").on(table.proposalId),
    uniqueVote: uniqueIndex("governance_votes_unique_idx").on(
      table.proposalId,
      table.voterType,
      table.voterId,
    ),
  }),
);

export type CouncilMember = typeof councilMembers.$inferSelect;
export type NewCouncilMember = typeof councilMembers.$inferInsert;
export type CouncilSeat = typeof councilSeats.$inferSelect;
export type NewCouncilSeat = typeof councilSeats.$inferInsert;
export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type ConversationParticipant = typeof conversationParticipants.$inferSelect;
export type NewConversationParticipant = typeof conversationParticipants.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type Execution = typeof executions.$inferSelect;
export type NewExecution = typeof executions.$inferInsert;
export type CouncilSession = typeof councilSessions.$inferSelect;
export type NewCouncilSession = typeof councilSessions.$inferInsert;
export type AgendaItem = typeof agendaItems.$inferSelect;
export type NewAgendaItem = typeof agendaItems.$inferInsert;
export type Proposal = typeof proposals.$inferSelect;
export type NewProposal = typeof proposals.$inferInsert;
export type Vote = typeof votes.$inferSelect;
export type NewVote = typeof votes.$inferInsert;
export type Decision = typeof decisions.$inferSelect;
export type NewDecision = typeof decisions.$inferInsert;
export type Dissent = typeof dissents.$inferSelect;
export type NewDissent = typeof dissents.$inferInsert;
export type Discussion = typeof discussions.$inferSelect;
export type NewDiscussion = typeof discussions.$inferInsert;
export type MemberEvaluation = typeof memberEvaluations.$inferSelect;
export type NewMemberEvaluation = typeof memberEvaluations.$inferInsert;
export const candidates = sqliteTable(
  "candidates",
  {
    id: text("id").primaryKey(),
    agentId: text("agent_id").notNull(),
    proposedSeat: integer("proposed_seat")
      .notNull()
      .references(() => councilSeats.seat, { onDelete: "restrict" }),
    proposedRole: text("proposed_role", { enum: ["permanent-founder", "at-large"] }).notNull(),
    nominatorId: text("nominator_id").notNull(),
    /** Council session in which the candidate was nominated (retained for appointment audit context). */
    session_id: text("session_id"),
    /** Governance proposal whose eligible founder votes approve the candidate (authoritative approval source). */
    appointment_proposal_id: text("appointment_proposal_id"),
    /** Approved persona for dynamic appointees (filled at acceptance). */
    persona: text("persona"),
    communicationStyle: text("communication_style"),
    coreValues: text("core_values", { mode: "json" }),
    expertise: text("expertise", { mode: "json" }),
    decisionApproach: text("decision_approach"),
    status: text("status", {
      enum: ["nominated", "under_evaluation", "approved", "rejected", "appointed", "withdrawn"],
    })
      .default("nominated")
      .notNull(),
    founderApprovals: text("founder_approvals", { mode: "json" }).notNull(), // agentIds of approving founders
    approvalsRequired: integer("approvals_required").notNull(),
    approvedAt: integer("approved_at", { mode: "timestamp" }),
    appointedAt: integer("appointed_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    agentIdIdx: index("candidates_agent_id_idx").on(table.agentId),
    proposedSeatIdx: index("candidates_proposed_seat_idx").on(table.proposedSeat),
    statusIdx: index("candidates_status_idx").on(table.status),
    uniqueCandidate: uniqueIndex("candidates_unique_idx").on(table.agentId, table.proposedSeat),
  }),
);

export const appointmentAudit = sqliteTable(
  "appointment_audit",
  {
    id: text("id").primaryKey(),
    candidateId: text("candidate_id")
      .notNull()
      .references(() => candidates.id, { onDelete: "cascade" }),
    targetSeat: integer("target_seat").notNull(), // Council seat the candidate is appointed to
    action: text("action", {
      enum: ["nominated", "approved", "rejected", "appointed", "withdrawn"],
    }).notNull(),
    actorId: text("actor_id").notNull(), // founder agentId or owner-principal
    actorType: text("actor_type", { enum: ["owner", "council_member", "system"] }).notNull(),
    approvingFounderIds: text("approving_founder_ids", { mode: "json" }), // agentIds of approving founders (for 'appointed' actions)
    resultingMembershipId: text("resulting_membership_id"), // council_members.id of the appointed member
    details: text("details", { mode: "json" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => ({
    candidateIdx: index("appointment_audit_candidate_idx").on(table.candidateId),
    actorIdx: index("appointment_audit_actor_idx").on(table.actorId),
    targetSeatIdx: index("appointment_audit_target_seat_idx").on(table.targetSeat),
  }),
);

export const systemState = sqliteTable("system_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .default(sql`(unixepoch() * 1000)`)
    .notNull(),
});

export type GovernanceProposal = typeof governanceProposals.$inferSelect;
export type NewGovernanceProposal = typeof governanceProposals.$inferInsert;
export type GovernanceVote = typeof governanceVotes.$inferSelect;
export type NewGovernanceVote = typeof governanceVotes.$inferInsert;
export type Candidate = typeof candidates.$inferSelect;
export type NewCandidate = typeof candidates.$inferInsert;
export type AppointmentAudit = typeof appointmentAudit.$inferSelect;
export type NewAppointmentAudit = typeof appointmentAudit.$inferInsert;

export const workflowDefinitions = sqliteTable(
  "workflow_definitions",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    version: text("version").notNull(),
    status: text("status", { enum: ["draft", "active", "deprecated"] })
      .notNull()
      .default("draft"),
    definition: text("definition", { mode: "json" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (table) => ({
    workspaceIdx: index("workflow_definitions_workspace_id_idx").on(table.workspaceId),
    nameIdx: uniqueIndex("workflow_definitions_name_workspace_unique_idx").on(
      table.name,
      table.workspaceId,
    ),
    statusIdx: index("workflow_definitions_status_idx").on(table.status),
  }),
);
