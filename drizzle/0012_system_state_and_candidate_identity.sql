-- Migration 0012: System state table for durable startup recovery guard
-- and candidate identity fields to capture approved persona data.
CREATE TABLE `system_state` (
    `key` text PRIMARY KEY NOT NULL,
    `value` text NOT NULL,
    `updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);

-- Candidate identity fields: store approved persona data for dynamic appointees
ALTER TABLE `candidates` ADD COLUMN `persona` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `communication_style` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `core_values` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `expertise` text;--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `decision_approach` text;--> statement-breakpoint
