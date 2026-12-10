-- DB-01: Preserve historical evaluation metrics explicitly. These values are
-- not discarded: every evaluation is archived before any table rebuild, and
-- migration 0012 restores missing rows and legacy metric values.
CREATE TABLE `member_evaluation_history` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`seat_number` integer NOT NULL,
	`lowest_vote_count` integer NOT NULL,
	`meeting_ids` text NOT NULL,
	`meetings_excluded` integer DEFAULT 0 NOT NULL,
	`recommendation` text NOT NULL,
	`evaluated_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`legacyMeetingsAttended` integer,
	`legacy_meetings_total` integer,
	`legacy_quality_score` integer
);
--> statement-breakpoint
INSERT INTO `member_evaluation_history` (
	`id`, `member_id`, `seat_number`, `lowest_vote_count`, `meeting_ids`,
	`meetings_excluded`, `recommendation`, `evaluated_by`, `created_at`,
	`legacyMeetingsAttended`, `legacy_meetings_total`, `legacy_quality_score`
)
SELECT
	`id`, `member_id`, `seat_number`, `lowest_vote_count`, `meeting_ids`,
	`meetings_excluded`, `recommendation`, `evaluated_by`, `created_at`,
	NULL as `legacyMeetingsAttended`, NULL as `legacy_meetings_total`, NULL as `legacy_quality_score`
FROM `member_evaluations`;
--> statement-breakpoint
CREATE TABLE `system_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_council_members` (
	`id` text PRIMARY KEY NOT NULL,
	`seat` integer NOT NULL,
	`role` text NOT NULL CHECK(`role` IN ('permanent-founder', 'at-large')),
	`agent_id` text NOT NULL,
	`term_start` integer NOT NULL,
	`term_end` integer,
	`elected_at` integer,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_council_members`("id", "seat", "role", "agent_id", "term_start", "term_end", "elected_at", "active", "created_at", "updated_at") SELECT "id", "seat", "role", "agent_id", "term_start", "term_end", "elected_at", "active", "created_at", "updated_at" FROM `council_members`;--> statement-breakpoint
DROP TABLE `council_members`;--> statement-breakpoint
ALTER TABLE `__new_council_members` RENAME TO `council_members`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `council_members_agent_id_idx` ON `council_members` (`agent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `council_members_active_seat_idx` ON `council_members` (`seat`) WHERE active = 1;--> statement-breakpoint
CREATE TABLE `__new_council_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text DEFAULT 'ordinary' NOT NULL,
	`convened_by` text NOT NULL,
	`convened_at` integer NOT NULL,
	`closed_at` integer,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`quorum` integer DEFAULT 6 NOT NULL,
	`quorum_achieved` integer DEFAULT false NOT NULL,
	`conversation_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_council_sessions`("id", "type", "convened_by", "convened_at", "closed_at", "status", "quorum", "quorum_achieved", "conversation_id", "created_at", "updated_at") SELECT "id", "type", "convened_by", "convened_at", "closed_at", "status", "quorum", "quorum_achieved", "conversation_id", "created_at", "updated_at" FROM `council_sessions`;--> statement-breakpoint
DROP TABLE `council_sessions`;--> statement-breakpoint
ALTER TABLE `__new_council_sessions` RENAME TO `council_sessions`;--> statement-breakpoint
CREATE INDEX `council_sessions_status_idx` ON `council_sessions` (`status`);--> statement-breakpoint
CREATE INDEX `council_sessions_type_idx` ON `council_sessions` (`type`);--> statement-breakpoint
CREATE INDEX `council_sessions_conversation_idx` ON `council_sessions` (`conversation_id`);--> statement-breakpoint
CREATE TABLE `__new_discussions` (
	`conversation_id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`current_turn` integer DEFAULT 0 NOT NULL,
	`max_turns` integer DEFAULT 20 NOT NULL,
	`participant_actor_ids` text NOT NULL,
	`current_speaker_index` integer DEFAULT 0 NOT NULL,
	`last_message_id` text,
	`started_at` integer,
	`completed_at` integer,
	`failure_reason` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`last_message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_discussions`("conversation_id", "status", "current_turn", "max_turns", "participant_actor_ids", "current_speaker_index", "last_message_id", "started_at", "completed_at", "failure_reason", "created_at", "updated_at") SELECT "conversation_id", "status", "current_turn", "max_turns", "participant_actor_ids", "current_speaker_index", "last_message_id", "started_at", "completed_at", "failure_reason", "created_at", "updated_at" FROM `discussions`;--> statement-breakpoint
DROP TABLE `discussions`;--> statement-breakpoint
ALTER TABLE `__new_discussions` RENAME TO `discussions`;--> statement-breakpoint
CREATE INDEX `discussions_status_idx` ON `discussions` (`status`);--> statement-breakpoint
CREATE TABLE `__new_executions` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`member_id` text NOT NULL,
	`triggering_message_id` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`input_context` text,
	`output_message_id` text,
	`error_message` text,
	`started_at` integer,
	`completed_at` integer,
	`duration_ms` integer,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`max_retries` integer DEFAULT 3 NOT NULL,
	`timeout_ms` integer DEFAULT 120000 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`member_id`) REFERENCES `council_members`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`triggering_message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`output_message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_executions`("id", "conversation_id", "member_id", "triggering_message_id", "status", "input_context", "output_message_id", "error_message", "started_at", "completed_at", "duration_ms", "retry_count", "max_retries", "timeout_ms", "created_at", "updated_at") SELECT "id", "conversation_id", "member_id", "triggering_message_id", "status", "input_context", "output_message_id", "error_message", "started_at", "completed_at", "duration_ms", "retry_count", "max_retries", "timeout_ms", "created_at", "updated_at" FROM `executions`;--> statement-breakpoint
DROP TABLE `executions`;--> statement-breakpoint
ALTER TABLE `__new_executions` RENAME TO `executions`;--> statement-breakpoint
CREATE INDEX `executions_conversation_idx` ON `executions` (`conversation_id`);--> statement-breakpoint
CREATE INDEX `executions_member_idx` ON `executions` (`member_id`);--> statement-breakpoint
CREATE INDEX `executions_status_idx` ON `executions` (`status`);--> statement-breakpoint
CREATE INDEX `executions_trigger_idx` ON `executions` (`triggering_message_id`);--> statement-breakpoint
CREATE TABLE `__new_member_evaluations` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`seat_number` integer NOT NULL,
	`lowest_vote_count` integer NOT NULL,
	`meeting_ids` text NOT NULL,
	`meetings_excluded` integer DEFAULT 0 NOT NULL,
	`recommendation` text NOT NULL,
	`evaluated_by` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `council_members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_member_evaluations`("id", "member_id", "seat_number", "lowest_vote_count", "meeting_ids", "meetings_excluded", "recommendation", "evaluated_by", "created_at") SELECT "id", "member_id", "seat_number", "lowest_vote_count", "meeting_ids", "meetings_excluded", "recommendation", "evaluated_by", "created_at" FROM `member_evaluations`;--> statement-breakpoint
DROP TABLE `member_evaluations`;--> statement-breakpoint
ALTER TABLE `__new_member_evaluations` RENAME TO `member_evaluations`;--> statement-breakpoint
CREATE INDEX `member_evaluations_member_idx` ON `member_evaluations` (`member_id`);--> statement-breakpoint
ALTER TABLE `candidates` ADD `session_id` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `appointment_proposal_id` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `persona` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `communication_style` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `core_values` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `expertise` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD `decision_approach` text;