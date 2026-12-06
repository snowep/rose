-- Migration 0009: Add session type, quorum achieved, and conversation link to council_sessions
-- Supports the Initial Founder Seating Session governance workflow.
-- The session type distinguishes initial-founder-seating (special 4-founder session)
-- from ordinary (normal 6-member quorum Council meetings).
-- quorumAchieved records whether normal quorum was actually met (not just the quorum number).
-- conversationId links the session to its Council conversation/transcript.

ALTER TABLE `council_sessions` ADD COLUMN `type` text DEFAULT 'ordinary' NOT NULL;--> statement-breakpoint
ALTER TABLE `council_sessions` ADD COLUMN `quorum_achieved` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `council_sessions` ADD COLUMN `conversation_id` text;--> statement-breakpoint
CREATE INDEX `council_sessions_type_idx` ON `council_sessions` (`type`);--> statement-breakpoint
CREATE INDEX `council_sessions_conversation_idx` ON `council_sessions` (`conversation_id`);--> statement-breakpoint
