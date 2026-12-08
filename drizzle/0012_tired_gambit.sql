PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_agenda_items` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`proposer_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`order` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `council_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_agenda_items`("id", "session_id", "title", "description", "proposer_id", "status", "order", "created_at", "updated_at") SELECT "id", "session_id", "title", "description", "proposer_id", "status", "order", "created_at", "updated_at" FROM `agenda_items`;--> statement-breakpoint
DROP TABLE `agenda_items`;--> statement-breakpoint
ALTER TABLE `__new_agenda_items` RENAME TO `agenda_items`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `agenda_items_session_idx` ON `agenda_items` (`session_id`);--> statement-breakpoint
CREATE INDEX `agenda_items_order_idx` ON `agenda_items` (`order`);--> statement-breakpoint
CREATE TABLE `__new_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`proposal_id` text NOT NULL,
	`motion` text NOT NULL,
	`proposer_id` text NOT NULL,
	`outcome` text NOT NULL,
	`yes_count` integer NOT NULL,
	`no_count` integer NOT NULL,
	`abstain_count` integer NOT NULL,
	`absent_count` integer NOT NULL,
	`quorum_met` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`implemented_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `council_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`proposal_id`) REFERENCES `proposals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_decisions`("id", "session_id", "proposal_id", "motion", "proposer_id", "outcome", "yes_count", "no_count", "abstain_count", "absent_count", "quorum_met", "created_at", "implemented_at") SELECT "id", "session_id", "proposal_id", "motion", "proposer_id", "outcome", "yes_count", "no_count", "abstain_count", "absent_count", "quorum_met", "created_at", "implemented_at" FROM `decisions`;--> statement-breakpoint
DROP TABLE `decisions`;--> statement-breakpoint
ALTER TABLE `__new_decisions` RENAME TO `decisions`;--> statement-breakpoint
CREATE INDEX `decisions_session_idx` ON `decisions` (`session_id`);--> statement-breakpoint
CREATE INDEX `decisions_proposal_idx` ON `decisions` (`proposal_id`);--> statement-breakpoint
CREATE TABLE `__new_dissents` (
	`id` text PRIMARY KEY NOT NULL,
	`decision_id` text NOT NULL,
	`member_id` text NOT NULL,
	`rationale` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`decision_id`) REFERENCES `decisions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_dissents`("id", "decision_id", "member_id", "rationale", "created_at") SELECT "id", "decision_id", "member_id", "rationale", "created_at" FROM `dissents`;--> statement-breakpoint
DROP TABLE `dissents`;--> statement-breakpoint
ALTER TABLE `__new_dissents` RENAME TO `dissents`;--> statement-breakpoint
CREATE INDEX `dissents_decision_idx` ON `dissents` (`decision_id`);--> statement-breakpoint
CREATE TABLE `__new_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`agenda_item_id` text NOT NULL,
	`motion` text NOT NULL,
	`proposer_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `council_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`agenda_item_id`) REFERENCES `agenda_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_proposals`("id", "session_id", "agenda_item_id", "motion", "proposer_id", "status", "created_at", "updated_at") SELECT "id", "session_id", "agenda_item_id", "motion", "proposer_id", "status", "created_at", "updated_at" FROM `proposals`;--> statement-breakpoint
DROP TABLE `proposals`;--> statement-breakpoint
ALTER TABLE `__new_proposals` RENAME TO `proposals`;--> statement-breakpoint
CREATE INDEX `proposals_session_idx` ON `proposals` (`session_id`);--> statement-breakpoint
CREATE INDEX `proposals_agenda_idx` ON `proposals` (`agenda_item_id`);--> statement-breakpoint
CREATE TABLE `__new_votes` (
	`id` text PRIMARY KEY NOT NULL,
	`proposal_id` text NOT NULL,
	`member_id` text NOT NULL,
	`vote` text NOT NULL,
	`rationale` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`proposal_id`) REFERENCES `proposals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_votes`("id", "proposal_id", "member_id", "vote", "rationale", "created_at") SELECT "id", "proposal_id", "member_id", "vote", "rationale", "created_at" FROM `votes`;--> statement-breakpoint
DROP TABLE `votes`;--> statement-breakpoint
ALTER TABLE `__new_votes` RENAME TO `votes`;--> statement-breakpoint
CREATE INDEX `votes_proposal_idx` ON `votes` (`proposal_id`);--> statement-breakpoint
CREATE INDEX `votes_member_idx` ON `votes` (`member_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `votes_unique_idx` ON `votes` (`proposal_id`,`member_id`);--> statement-breakpoint
ALTER TABLE `member_evaluations` ADD `legacy_meetings_attended` integer;--> statement-breakpoint
ALTER TABLE `member_evaluations` ADD `legacy_meetings_total` integer;--> statement-breakpoint
ALTER TABLE `member_evaluations` ADD `legacy_quality_score` integer;--> statement-breakpoint

-- DB-01: Restore evaluations archived by migration 0011. This preserves both
-- the complete evaluation rows and their historical metric values.
INSERT OR IGNORE INTO `member_evaluations` (
	`id`, `member_id`, `seat_number`, `lowest_vote_count`, `meeting_ids`,
	`meetings_excluded`, `recommendation`, `evaluated_by`, `created_at`,
	`legacy_meetings_attended`, `legacy_meetings_total`, `legacy_quality_score`
)
SELECT
	`id`, `member_id`, `seat_number`, `lowest_vote_count`, `meeting_ids`,
	`meetings_excluded`, `recommendation`, `evaluated_by`, `created_at`,
	`legacy_meetings_attended`, `legacy_meetings_total`, `legacy_quality_score`
FROM `member_evaluation_history`;--> statement-breakpoint
UPDATE `member_evaluations`
SET
	`legacy_meetings_attended` = (
		SELECT `legacy_meetings_attended` FROM `member_evaluation_history`
		WHERE `member_evaluation_history`.`id` = `member_evaluations`.`id`
	),
	`legacy_meetings_total` = (
		SELECT `legacy_meetings_total` FROM `member_evaluation_history`
		WHERE `member_evaluation_history`.`id` = `member_evaluations`.`id`
	),
	`legacy_quality_score` = (
		SELECT `legacy_quality_score` FROM `member_evaluation_history`
		WHERE `member_evaluation_history`.`id` = `member_evaluations`.`id`
	)
WHERE EXISTS (
	SELECT 1 FROM `member_evaluation_history`
	WHERE `member_evaluation_history`.`id` = `member_evaluations`.`id`
);