/**
 * Frontend-facing Council identity exports.
 *
 * Re-exports types and lookup functions from the domain layer
 * for use in React components without pulling in server-only code.
 */

import {
  COUNCIL_IDENTITIES,
  DIVISION_HEAD_IDENTITIES,
  getIdentityByAgentId,
  getIdentityBySeat,
  getOccupiedIdentities,
  type CouncilIdentity,
  type DivisionHeadIdentity,
} from "./identities";

export {
  COUNCIL_IDENTITIES,
  DIVISION_HEAD_IDENTITIES,
  getIdentityByAgentId,
  getIdentityBySeat,
  getOccupiedIdentities,
  type CouncilIdentity,
  type DivisionHeadIdentity,
};

/**
 * Resolve a participant's actorId to a display name using Council identities.
 * Handles both owner and council_member types.
 */
export function resolveSenderName(
  actorId: string,
  actorType: "owner" | "council_member" | "system",
  participants: { actorId: string; actorType: string }[],
): { name: string; isOwner: boolean; seat?: number; agentId?: string } {
  if (actorType === "owner") {
    return { name: "You", isOwner: true };
  }

  if (actorType === "system") {
    return { name: "System", isOwner: false };
  }

  // council_member: look up by agentId in COUNCIL_IDENTITIES
  const identity = getIdentityByAgentId(actorId);
  if (identity) {
    return {
      name: identity.name,
      isOwner: false,
      seat: identity.seat,
      agentId: identity.agentId,
    };
  }

  // Fallback: check if it's in participants (for backward compat)
  const participant = participants.find(
    (p) => p.actorId === actorId && p.actorType === "council_member",
  );
  if (participant) {
    return { name: `Member (${actorId.slice(-8)})`, isOwner: false };
  }

  return { name: actorId, isOwner: false };
}
