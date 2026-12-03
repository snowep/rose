-- Migration 0003: Actor-based participant model + discussions + governance tables
-- Part 1: conversation_participants member_id -> actor_type/actor_id
-- The owner ("owner-principal") is not a council_members row, so member_id FK broke owner participation.

PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conversation_participants` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`actor_type` text NOT NULL,
	`actor_id` text NOT NULL,
	`joined_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`left_at` integer,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
-- Preserve existing participants: member_id values were council member ids; classify by role
INSERT INTO `__new_conversation_participants`("id", "conversation_id", "actor_type", "actor_id", "joined_at", "left_at")
SELECT "id", "conversation_id",
	CASE WHEN "role" = 'owner' THEN 'owner' ELSE 'council_member' END,
	"member_id", "joined_at", "left_at"
FROM `conversation_participants`;--> statement-breakpoint
DROP TABLE `conversation_participants`;--> statement-breakpoint
ALTER TABLE `__new_conversation_participants` RENAME TO `conversation_participants`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `conversation_participants_conversation_idx` ON `conversation_participants` (`conversation_id`);--> statement-breakpoint
CREATE INDEX `conversation_participants_actor_idx` ON `conversation_participants` (`actor_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `conversation_participants_unique_idx` ON `conversation_participants` (`conversation_id`,`actor_type`,`actor_id`);--> statement-breakpoint

-- Part 2: discussions — persistent discussion lifecycle state
CREATE TABLE `discussions` (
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
);--> statement-breakpoint
CREATE INDEX `discussions_status_idx` ON `discussions` (`status`);--> statement-breakpoint

-- Part 3: member_evaluations — persisted replacement evaluations
CREATE TABLE `member_evaluations` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`seat_number` integer NOT NULL,
	`meetings_attended` integer NOT NULL,
	`meetings_total` integer NOT NULL,
	`quality_score` integer NOT NULL,
	`recommendation` text NOT NULL,
	`evaluated_by` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `council_members`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `member_evaluations_member_idx` ON `member_evaluations` (`member_id`);--> statement-breakpoint

-- Part 4: governance_proposals + governance_votes — enforceable governance
CREATE TABLE `governance_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`scope` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`proposer_id` text NOT NULL,
	`required_approvals` integer NOT NULL,
	`voter_type` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`decided_at` integer
);--> statement-breakpoint
CREATE INDEX `governance_proposals_status_idx` ON `governance_proposals` (`status`);--> statement-breakpoint
CREATE TABLE `governance_votes` (
	`id` text PRIMARY KEY NOT NULL,
	`proposal_id` text NOT NULL,
	`voter_type` text NOT NULL,
	`voter_id` text NOT NULL,
	`vote` text NOT NULL,
	`rationale` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`proposal_id`) REFERENCES `governance_proposals`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `governance_votes_proposal_idx` ON `governance_votes` (`proposal_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `governance_votes_unique_idx` ON `governance_votes` (`proposal_id`,`voter_type`,`voter_id`);
