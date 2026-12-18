-- Migration 0017: Add workflow_definitions table for V1-7.01 workflow definition model
CREATE TABLE IF NOT EXISTS `workflow_definitions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`version` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`definition` text NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_by` text
);--> statement-breakpoint
CREATE INDEX `workflow_definitions_workspace_id_idx` ON `workflow_definitions` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `workflow_definitions_status_idx` ON `workflow_definitions` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `workflow_definitions_name_workspace_unique_idx` ON `workflow_definitions` (`name`, `workspace_id`);
