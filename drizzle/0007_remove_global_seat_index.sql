-- Migration 0007: Remove global seat uniqueness from council_members
-- The global unique index on `seat` conflicts with historical inactive records
-- and prevents safe seat reuse.
-- The partial unique index on (seat) WHERE active = 1 guarantees only one
-- active member per seat while allowing multiple inactive historical records.

DROP INDEX `council_members_seat_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `council_members_active_seat_idx` ON `council_members` (`seat`) WHERE active = 1;
