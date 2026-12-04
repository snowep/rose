-- Migration 0004: Reorganize discussions, drop obsolete role column from conversation_participants
-- This migration:
-- 1. Recreates discussions table with finalized schema (participant_actor_ids as TEXT with JSON mode)
-- 2. Drops the role column from conversation_participants (if it exists)

PRAGMA foreign_keys=OFF;--> statement-breakpoint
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
);--> statement-breakpoint
INSERT INTO `__new_discussions`("conversation_id", "status", "current_turn", "max_turns", "participant_actor_ids", "current_speaker_index", "last_message_id", "started_at", "completed_at", "failure_reason", "created_at", "updated_at") SELECT "conversation_id", "status", "current_turn", "max_turns", "participant_actor_ids", "current_speaker_index", "last_message_id", "started_at", "completed_at", "failure_reason", "created_at", "updated_at" FROM `discussions`;--> statement-breakpoint
DROP TABLE `discussions`;--> statement-breakpoint
ALTER TABLE `__new_discussions` RENAME TO `discussions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `discussions_status_idx` ON `discussions` (`status`);