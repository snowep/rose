-- Migration 0008: Create candidates and appointment_audit tables
-- These tables support the Initial Founder Seating Session governance workflow.
-- Candidates represent nominated individuals for vacant Council seats.
-- Appointment audit records every lifecycle transition with full traceability.

CREATE TABLE `candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`agent_id` text NOT NULL,
	`proposed_seat` integer NOT NULL,
	`proposed_role` text NOT NULL,
	`nominator_id` text NOT NULL,
	`status` text DEFAULT 'nominated' NOT NULL,
	`founder_approvals` text NOT NULL,
	`approvals_required` integer NOT NULL,
	`approved_at` integer,
	`appointed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);--> statement-breakpoint
CREATE INDEX `candidates_agent_id_idx` ON `candidates` (`agent_id`);--> statement-breakpoint
CREATE INDEX `candidates_proposed_seat_idx` ON `candidates` (`proposed_seat`);--> statement-breakpoint
CREATE INDEX `candidates_status_idx` ON `candidates` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `candidates_unique_idx` ON `candidates` (`agent_id`, `proposed_seat`);--> statement-breakpoint
CREATE TABLE `appointment_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`candidate_id` text NOT NULL,
	`target_seat` integer NOT NULL,
	`action` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_type` text NOT NULL,
	`approving_founder_ids` text,
	`resulting_membership_id` text,
	`details` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `appointment_audit_candidate_idx` ON `appointment_audit` (`candidate_id`);--> statement-breakpoint
CREATE INDEX `appointment_audit_actor_idx` ON `appointment_audit` (`actor_id`);--> statement-breakpoint
CREATE INDEX `appointment_audit_target_seat_idx` ON `appointment_audit` (`target_seat`);
