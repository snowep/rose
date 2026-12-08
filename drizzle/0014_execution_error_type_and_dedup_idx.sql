PRAGMA foreign_keys=OFF;--> statement-breakpoint
ALTER TABLE `executions` ADD `error_type` text;--> statement-breakpoint
CREATE UNIQUE INDEX `executions_unique_member_trigger_idx` ON `executions` (`member_id`, `triggering_message_id`) WHERE status IN ('queued', 'running');--> statement-breakpoint
PRAGMA foreign_keys=ON;
