-- Migration for Prompt 002-C: Re-align Council structure
-- Division Heads are now separate from Council members

-- Step 1: Align council_members role enum - convert division-head to at-large
UPDATE `council_members` SET `role` = 'at-large' WHERE `role` = 'division-head';--> statement-breakpoint

-- Step 2: Align council_seats role enum - convert division-head to at-large
UPDATE `council_seats` SET `role` = 'at-large' WHERE `role` = 'division-head';--> statement-breakpoint

-- Step 3: Set is_permanent for seats 2, 3, 4 (Virgil Abloh, Shawn Stüssy, Kwon Ji-yong)
UPDATE `council_seats` SET `is_permanent` = 1 WHERE `seat` IN (2, 3, 4);--> statement-breakpoint

-- Step 4: Drop deprecated division_id columns
ALTER TABLE `council_members` DROP COLUMN `division_id`;--> statement-breakpoint
ALTER TABLE `council_seats` DROP COLUMN `division_id`;