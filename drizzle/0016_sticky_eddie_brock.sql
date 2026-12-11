-- Migration 0016: Add foreign-key constraints on council_members.seat and candidates.proposed_seat
-- referencing council_seats.seat.
--
-- SQLite cannot add FOREIGN KEY constraints to existing columns, so both tables
-- are rebuilt with the constraint and all existing indexes are recreated.
--
-- Safe on fresh installations and upgrades:
--   - council_seats is created in migration 0000, so the parent table exists.
--   - Existing seat values must reference a valid council_seats.seat; seed data
--     (seats 1-11) satisfies this on every deployment.

PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`agent_id` text NOT NULL,
	`proposed_seat` integer NOT NULL,
	`proposed_role` text NOT NULL,
	`nominator_id` text NOT NULL,
	`session_id` text,
	`appointment_proposal_id` text,
	`persona` text,
	`communication_style` text,
	`core_values` text,
	`expertise` text,
	`decision_approach` text,
	`status` text DEFAULT 'nominated' NOT NULL,
	`founder_approvals` text NOT NULL,
	`approvals_required` integer NOT NULL,
	`approved_at` integer,
	`appointed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`proposed_seat`) REFERENCES `council_seats`(`seat`) ON UPDATE no action ON DELETE restrict
);--> statement-breakpoint
INSERT INTO `__new_candidates`(`id`, `agent_id`, `proposed_seat`, `proposed_role`, `nominator_id`, `session_id`, `appointment_proposal_id`, `persona`, `communication_style`, `core_values`, `expertise`, `decision_approach`, `status`, `founder_approvals`, `approvals_required`, `approved_at`, `appointed_at`, `created_at`, `updated_at`)
SELECT `id`, `agent_id`, `proposed_seat`, `proposed_role`, `nominator_id`, `session_id`, `appointment_proposal_id`, `persona`, `communication_style`, `core_values`, `expertise`, `decision_approach`, `status`, `founder_approvals`, `approvals_required`, `approved_at`, `appointed_at`, `created_at`, `updated_at` FROM `candidates`;--> statement-breakpoint
DROP TABLE `candidates`;--> statement-breakpoint
ALTER TABLE `__new_candidates` RENAME TO `candidates`;--> statement-breakpoint
CREATE INDEX `candidates_agent_id_idx` ON `candidates` (`agent_id`);--> statement-breakpoint
CREATE INDEX `candidates_proposed_seat_idx` ON `candidates` (`proposed_seat`);--> statement-breakpoint
CREATE INDEX `candidates_status_idx` ON `candidates` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `candidates_unique_idx` ON `candidates` (`agent_id`, `proposed_seat`);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_council_members` (
	`id` text PRIMARY KEY NOT NULL,
	`seat` integer NOT NULL,
	`role` text NOT NULL,
	`agent_id` text NOT NULL,
	`term_start` integer NOT NULL,
	`term_end` integer,
	`elected_at` integer,
	`active` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`seat`) REFERENCES `council_seats`(`seat`) ON UPDATE no action ON DELETE restrict,
	CHECK(`role` IN ('permanent-founder', 'at-large'))
);--> statement-breakpoint
INSERT INTO `__new_council_members`(`id`, `seat`, `role`, `agent_id`, `term_start`, `term_end`, `elected_at`, `active`, `created_at`, `updated_at`)
SELECT `id`, `seat`, `role`, `agent_id`, `term_start`, `term_end`, `elected_at`, `active`, `created_at`, `updated_at` FROM `council_members`;--> statement-breakpoint
DROP TABLE `council_members`;--> statement-breakpoint
ALTER TABLE `__new_council_members` RENAME TO `council_members`;--> statement-breakpoint
CREATE INDEX `council_members_agent_id_idx` ON `council_members` (`agent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `council_members_active_seat_idx` ON `council_members` (`seat`) WHERE `active` = 1;--> statement-breakpoint
PRAGMA foreign_keys=ON;
