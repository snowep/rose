-- Migration 0005: Add active column to council_members

-- Add active column to council_members with default true
ALTER TABLE `council_members` ADD COLUMN `active` integer DEFAULT 1;