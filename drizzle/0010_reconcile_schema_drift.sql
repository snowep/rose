-- Migration 0010: Reconcile schema drift between migration chain and TypeScript schema
-- DB-02: Reconcile member_evaluations columns (meetings_attended/total/quality_score -> lowest_vote_count/meeting_ids/meetings_excluded)
-- DB-03: Add target_seat and target_member_id to governance_proposals
-- DB-04: Enforce NOT NULL on council_members.active
-- DB-05: Add FK constraint on council_sessions.conversation_id

-- DB-02: Recreate member_evaluations table with correct columns + legacy preservation
PRAGMA foreign_keys=OFF;--> statement-breakpoint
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
  -- Legacy columns to preserve historical evaluation data
  `legacy_meetings_attended` integer,
  `legacy_meetings_total` integer,
  `legacy_quality_score` integer,
  FOREIGN KEY (`member_id`) REFERENCES `council_members`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
INSERT INTO `__new_member_evaluations`(`id`, `member_id`, `seat_number`, `lowest_vote_count`, `meeting_ids`, `meetings_excluded`, `recommendation`, `evaluated_by`, `created_at`, `legacy_meetings_attended`, `legacy_meetings_total`, `legacy_quality_score`)
SELECT `id`, `member_id`, `seat_number`, 0, '[]', 0, `recommendation`, `evaluated_by`, `created_at`, `meetings_attended`, `meetings_total`, `quality_score`
FROM `member_evaluations`;--> statement-breakpoint
DROP TABLE `member_evaluations`;--> statement-breakpoint
ALTER TABLE `__new_member_evaluations` RENAME TO `member_evaluations`;--> statement-breakpoint
CREATE INDEX `member_evaluations_member_idx` ON `member_evaluations` (`member_id`);--> statement-breakpoint

-- DB-03: Add target_seat and target_member_id to governance_proposals
ALTER TABLE `governance_proposals` ADD COLUMN `target_seat` integer;--> statement-breakpoint
ALTER TABLE `governance_proposals` ADD COLUMN `target_member_id` text;--> statement-breakpoint

-- DB-04: Enforce NOT NULL on council_members.active
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_council_members` (
  `id` text PRIMARY KEY,
  `seat` integer NOT NULL,
  `role` text NOT NULL CHECK(`role` IN ('permanent-founder', 'at-large')),
  `agent_id` text NOT NULL,
  `term_start` integer NOT NULL,
  `term_end` integer,
  `elected_at` integer,
  `active` integer DEFAULT 1 NOT NULL,
  `created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
  `updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);--> statement-breakpoint
INSERT INTO `__new_council_members`(`id`, `seat`, `role`, `agent_id`, `term_start`, `term_end`, `elected_at`, `active`, `created_at`, `updated_at`) SELECT `id`, `seat`, `role`, `agent_id`, `term_start`, `term_end`, `elected_at`, COALESCE(`active`, 1), `created_at`, `updated_at` FROM `council_members`;--> statement-breakpoint
DROP TABLE `council_members`;--> statement-breakpoint
ALTER TABLE `__new_council_members` RENAME TO `council_members`;--> statement-breakpoint
CREATE INDEX `council_members_agent_id_idx` ON `council_members` (`agent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `council_members_active_seat_idx` ON `council_members` (`seat`) WHERE `active` = 1;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint

-- DB-05: Recreate council_sessions with FK on conversation_id
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_council_sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `type` text DEFAULT 'ordinary' NOT NULL,
  `convened_by` text NOT NULL,
  `convened_at` integer NOT NULL,
  `closed_at` integer,
  `status` text DEFAULT 'scheduled' NOT NULL,
  `quorum` integer DEFAULT 6 NOT NULL,
  `quorum_achieved` integer DEFAULT 0 NOT NULL,
  `conversation_id` text,
  `created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
  `updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
  FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE set null ON UPDATE no action
);--> statement-breakpoint
INSERT INTO `__new_council_sessions`(`id`, `type`, `convened_by`, `convened_at`, `closed_at`, `status`, `quorum`, `quorum_achieved`, `conversation_id`, `created_at`, `updated_at`) SELECT `id`, `type`, `convened_by`, `convened_at`, `closed_at`, `status`, `quorum`, `quorum_achieved`, `conversation_id`, `created_at`, `updated_at` FROM `council_sessions`;--> statement-breakpoint
DROP TABLE `council_sessions`;--> statement-breakpoint
ALTER TABLE `__new_council_sessions` RENAME TO `council_sessions`;--> statement-breakpoint
CREATE INDEX `council_sessions_status_idx` ON `council_sessions` (`status`);--> statement-breakpoint
CREATE INDEX `council_sessions_type_idx` ON `council_sessions` (`type`);--> statement-breakpoint
CREATE INDEX `council_sessions_conversation_idx` ON `council_sessions` (`conversation_id`);--> statement-breakpoint
PRAGMA foreign_keys=ON;
