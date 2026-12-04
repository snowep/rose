-- Migration 0005: Reconcile legacy participant actor IDs to canonical agent IDs
--
-- Problem: Migration 0003 migrated member_id to actor_id without converting to agentId.
-- The actor_id should contain the canonical agent ID (e.g., "agent-atlarge-5"), not the
-- database member UUID (e.g., "council-member-xyz-123").
--
-- This migration:
-- 1. Updates conversation_participants where actor_type='council_member' and actor_id matches a member.id
--    to use the corresponding member.agent_id instead
-- 2. Preserves owner actor_id values (owner-principal stays as-is)
-- 3. Does not affect already-correct records (where actor_id already matches an agentId)
-- 4. Skips unmatched records (logs warning implicitly via no match)
--
-- Before: actor_id = council_members.id (UUID)
-- After:  actor_id = council_members.agent_id (canonical agent ID)

PRAGMA foreign_keys=OFF;--> statement-breakpoint
UPDATE conversation_participants
SET actor_id = (
  SELECT cm.agent_id
  FROM council_members cm
  WHERE cm.id = conversation_participants.actor_id
)
WHERE actor_type = 'council_member'
AND EXISTS (
  SELECT 1 FROM council_members cm
  WHERE cm.id = conversation_participants.actor_id
);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint