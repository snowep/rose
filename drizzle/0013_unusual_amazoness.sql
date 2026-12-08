PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_council_members` (
	`id` text PRIMARY KEY NOT NULL,
	`seat` integer NOT NULL,
	`role` text NOT NULL,
	`agent_id` text NOT NULL,
	`term_start` integer NOT NULL,
	`term_end` integer,
	`elected_at` integer,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	CONSTRAINT "council_members_role_check" CHECK("__new_council_members"."role" IN ('permanent-founder', 'at-large'))
);
--> statement-breakpoint
INSERT INTO `__new_council_members`("id", "seat", "role", "agent_id", "term_start", "term_end", "elected_at", "active", "created_at", "updated_at") SELECT "id", "seat", "role", "agent_id", "term_start", "term_end", "elected_at", "active", "created_at", "updated_at" FROM `council_members`;--> statement-breakpoint
DROP TABLE `council_members`;--> statement-breakpoint
ALTER TABLE `__new_council_members` RENAME TO `council_members`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `council_members_agent_id_idx` ON `council_members` (`agent_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `council_members_active_seat_idx` ON `council_members` (`seat`) WHERE active = 1;