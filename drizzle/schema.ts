import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const agendaItems = sqliteTable(
  "agenda_items",
  {
    id: text().primaryKey().notNull(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    title: text().notNull(),
    description: text().notNull(),
    proposerId: text("proposer_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    status: text().default("pending").notNull(),
    order: integer().notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    index("agenda_items_order_idx").on(table.order),
    index("agenda_items_session_idx").on(table.sessionId),
  ],
);

export const conversations = sqliteTable(
  "conversations",
  {
    id: text().primaryKey().notNull(),
    type: text().notNull(),
    title: text(),
    ownerId: text("owner_id").notNull(),
    status: text().default("active").notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    closedAt: integer("closed_at"),
  },
  (table) => [
    index("conversations_status_idx").on(table.status),
    index("conversations_owner_idx").on(table.ownerId),
  ],
);

export const councilMembers = sqliteTable(
  "council_members",
  {
    id: text().primaryKey().notNull(),
    seat: integer().notNull(),
    role: text().notNull(),
    agentId: text("agent_id").notNull(),
    termStart: integer("term_start").notNull(),
    termEnd: integer("term_end"),
    electedAt: integer("elected_at"),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    index("council_members_agent_id_idx").on(table.agentId),
    uniqueIndex("council_members_seat_idx").on(table.seat),
  ],
);

export const councilSeats = sqliteTable(
  "council_seats",
  {
    seat: integer().primaryKey().notNull(),
    isPermanent: integer("is_permanent").notNull(),
    role: text().notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [index("council_seats_is_permanent_idx").on(table.isPermanent)],
);

export const councilSessions = sqliteTable(
  "council_sessions",
  {
    id: text().primaryKey().notNull(),
    convenedBy: text("convened_by").notNull(),
    convenedAt: integer("convened_at").notNull(),
    closedAt: integer("closed_at"),
    status: text().default("scheduled").notNull(),
    quorum: integer().default(7).notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [index("council_sessions_status_idx").on(table.status)],
);

export const decisions = sqliteTable(
  "decisions",
  {
    id: text().primaryKey().notNull(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposals.id, { onDelete: "cascade" }),
    motion: text().notNull(),
    proposerId: text("proposer_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    outcome: text().notNull(),
    yesCount: integer("yes_count").notNull(),
    noCount: integer("no_count").notNull(),
    abstainCount: integer("abstain_count").notNull(),
    absentCount: integer("absent_count").notNull(),
    quorumMet: integer("quorum_met").notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    implementedAt: integer("implemented_at"),
  },
  (table) => [
    index("decisions_proposal_idx").on(table.proposalId),
    index("decisions_session_idx").on(table.sessionId),
  ],
);

export const dissents = sqliteTable(
  "dissents",
  {
    id: text().primaryKey().notNull(),
    decisionId: text("decision_id")
      .notNull()
      .references(() => decisions.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    rationale: text().notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [index("dissents_decision_idx").on(table.decisionId)],
);

export const executions = sqliteTable(
  "executions",
  {
    id: text().primaryKey().notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    triggeringMessageId: text("triggering_message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    status: text().default("queued").notNull(),
    inputContext: text("input_context", { mode: "json" }),
    outputMessageId: text("output_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    errorMessage: text("error_message"),
    /** Structured error category. Replaces parsing error_message. */
    errorType: text("error_type"),
    startedAt: integer("started_at"),
    completedAt: integer("completed_at"),
    durationMs: integer("duration_ms"),
    retryCount: integer("retry_count").default(0).notNull(),
    maxRetries: integer("max_retries").default(3).notNull(),
    timeoutMs: integer("timeout_ms").default(120000).notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    index("executions_trigger_idx").on(table.triggeringMessageId),
    index("executions_status_idx").on(table.status),
    index("executions_member_idx").on(table.memberId),
    index("executions_conversation_idx").on(table.conversationId),
    uniqueIndex("executions_unique_member_trigger_idx")
      .on(table.memberId, table.triggeringMessageId)
      .where(sql`status IN ('queued', 'running')`),
  ],
);

export const proposals = sqliteTable(
  "proposals",
  {
    id: text().primaryKey().notNull(),
    sessionId: text("session_id")
      .notNull()
      .references(() => councilSessions.id, { onDelete: "cascade" }),
    agendaItemId: text("agenda_item_id")
      .notNull()
      .references(() => agendaItems.id, { onDelete: "cascade" }),
    motion: text().notNull(),
    proposerId: text("proposer_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    status: text().default("pending").notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    index("proposals_agenda_idx").on(table.agendaItemId),
    index("proposals_session_idx").on(table.sessionId),
  ],
);

export const votes = sqliteTable(
  "votes",
  {
    id: text().primaryKey().notNull(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposals.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    vote: text().notNull(),
    rationale: text(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("votes_unique_idx").on(table.proposalId, table.memberId),
    index("votes_member_idx").on(table.memberId),
    index("votes_proposal_idx").on(table.proposalId),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text().primaryKey().notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: text("sender_id").notNull(),
    senderType: text("sender_type").notNull(),
    content: text().notNull(),
    messageType: text("message_type").default("text").notNull(),
    metadata: text(),
    replyToId: text("reply_to_id"),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    index("messages_reply_to_idx").on(table.replyToId),
    index("messages_created_at_idx").on(table.createdAt),
    index("messages_sender_idx").on(table.senderId),
    index("messages_conversation_idx").on(table.conversationId),
  ],
);

export const conversationParticipants = sqliteTable(
  "conversation_participants",
  {
    id: text().primaryKey().notNull(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id").notNull(),
    joinedAt: integer("joined_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    leftAt: integer("left_at"),
  },
  (table) => [
    uniqueIndex("conversation_participants_unique_idx").on(
      table.conversationId,
      table.actorType,
      table.actorId,
    ),
    index("conversation_participants_actor_idx").on(table.actorId),
    index("conversation_participants_conversation_idx").on(table.conversationId),
  ],
);

export const discussions = sqliteTable(
  "discussions",
  {
    conversationId: text("conversation_id")
      .primaryKey()
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    status: text().default("pending").notNull(),
    currentTurn: integer("current_turn").default(0).notNull(),
    maxTurns: integer("max_turns").default(20).notNull(),
    participantActorIds: text("participant_actor_ids").notNull(),
    currentSpeakerIndex: integer("current_speaker_index").default(0).notNull(),
    lastMessageId: text("last_message_id").references(() => messages.id, { onDelete: "set null" }),
    startedAt: integer("started_at"),
    completedAt: integer("completed_at"),
    failureReason: text("failure_reason"),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [index("discussions_status_idx").on(table.status)],
);

export const memberEvaluations = sqliteTable(
  "member_evaluations",
  {
    id: text().primaryKey().notNull(),
    memberId: text("member_id")
      .notNull()
      .references(() => councilMembers.id, { onDelete: "cascade" }),
    seatNumber: integer("seat_number").notNull(),
    meetingsAttended: integer("meetings_attended").notNull(),
    meetingsTotal: integer("meetings_total").notNull(),
    qualityScore: integer("quality_score").notNull(),
    recommendation: text().notNull(),
    evaluatedBy: text("evaluated_by").notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [index("member_evaluations_member_idx").on(table.memberId)],
);

export const governanceProposals = sqliteTable(
  "governance_proposals",
  {
    id: text().primaryKey().notNull(),
    scope: text().notNull(),
    title: text().notNull(),
    description: text().notNull(),
    proposerId: text("proposer_id").notNull(),
    requiredApprovals: integer("required_approvals").notNull(),
    voterType: text("voter_type").notNull(),
    status: text().default("pending").notNull(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    decidedAt: integer("decided_at"),
  },
  (table) => [index("governance_proposals_status_idx").on(table.status)],
);

export const governanceVotes = sqliteTable(
  "governance_votes",
  {
    id: text().primaryKey().notNull(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => governanceProposals.id, { onDelete: "cascade" }),
    voterType: text("voter_type").notNull(),
    voterId: text("voter_id").notNull(),
    vote: text().notNull(),
    rationale: text(),
    createdAt: integer("created_at")
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("governance_votes_unique_idx").on(table.proposalId, table.voterType, table.voterId),
    index("governance_votes_proposal_idx").on(table.proposalId),
  ],
);
