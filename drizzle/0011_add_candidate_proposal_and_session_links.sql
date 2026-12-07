-- Migration 0011: Link candidates to their acceptance proposal and nominating session
-- appointment_proposal_id records the governance proposal whose eligible founder votes
-- approve the candidate. This makes persisted votes (not a separate unsynchronized array)
-- the authoritative source of founder approvals.
-- session_id retains the council session in which the candidate was nominated, so the
-- appointment audit references the correct session instead of the nominator's identity.
ALTER TABLE `candidates` ADD COLUMN `appointment_proposal_id` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `session_id` text;--> statement-breakpoint
CREATE INDEX `candidates_appointment_proposal_idx` ON `candidates` (`appointment_proposal_id`);--> statement-breakpoint
CREATE INDEX `candidates_session_id_idx` ON `candidates` (`session_id`);--> statement-breakpoint
