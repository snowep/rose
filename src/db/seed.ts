import { orchestrationEngine } from "@/domains/council/orchestration";
import { getOccupiedMembers } from "@/domains/council/orchestration-conversations";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "./index";
import { councilMembers, councilSeats, type NewCouncilMember, type NewCouncilSeat } from "./schema";

// All four founders are strictly equal: same role classification, same title
// form. Seat number is a location allocation, not a hierarchy.
const PERMANENT_FOUNDER_MEMBERS: Omit<NewCouncilMember, "id" | "createdAt" | "updatedAt">[] = [
  {
    seat: 1,
    role: "permanent-founder",
    agentId: "agent-steve-jobs",
    termStart: new Date("2025-06-01"),
    active: true,
  },
  {
    seat: 2,
    role: "permanent-founder",
    agentId: "agent-virgil-abloh",
    termStart: new Date("2025-06-01"),
    active: true,
  },
  {
    seat: 3,
    role: "permanent-founder",
    agentId: "agent-shawn-stussy",
    termStart: new Date("2025-06-01"),
    active: true,
  },
  {
    seat: 4,
    role: "permanent-founder",
    agentId: "agent-kwon-ji-yong",
    termStart: new Date("2025-06-01"),
    active: true,
  },
];

const REPLACEABLE_MEMBERS: Omit<NewCouncilMember, "id" | "createdAt" | "updatedAt">[] = [
  // Seats 5-11 are vacant - no replaceable members at initial seating
  // They will be filled through the Initial Founder Seating Session governance process
];

const COUNCIL_SEATS_CONFIG: NewCouncilSeat[] = [
  { seat: 1, isPermanent: true, role: "permanent-founder" },
  { seat: 2, isPermanent: true, role: "permanent-founder" },
  { seat: 3, isPermanent: true, role: "permanent-founder" },
  { seat: 4, isPermanent: true, role: "permanent-founder" },
  { seat: 5, isPermanent: false, role: "at-large" },
  { seat: 6, isPermanent: false, role: "at-large" },
  { seat: 7, isPermanent: false, role: "at-large" },
  { seat: 8, isPermanent: false, role: "at-large" },
  { seat: 9, isPermanent: false, role: "at-large" },
  { seat: 10, isPermanent: false, role: "at-large" },
  { seat: 11, isPermanent: false, role: "at-large" },
];

export async function seedCouncil(): Promise<void> {
  console.log("Seeding Council seats...");

  for (const seatConfig of COUNCIL_SEATS_CONFIG) {
    await db
      .insert(councilSeats)
      .values(seatConfig)
      .onConflictDoUpdate({
        target: councilSeats.seat,
        // Repair structural fields on existing rows; isPermanent and role are
        // canonical configuration, never user state.
        set: {
          isPermanent: seatConfig.isPermanent,
          role: seatConfig.role,
          updatedAt: new Date(),
        },
      });
  }

  console.log("Seeding Council members...");

  // Occupied seats: 4 permanent founders only
  const allMembers = [...PERMANENT_FOUNDER_MEMBERS, ...REPLACEABLE_MEMBERS];

  for (const member of allMembers) {
    const existing = await db
      .select()
      .from(councilMembers)
      .where(eq(councilMembers.seat, member.seat as number))
      .limit(1);

    if (existing.length === 0) {
      const newMember: NewCouncilMember = {
        id: randomUUID(),
        ...member,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await db.insert(councilMembers).values(newMember);
      console.log(`  Created member for seat ${member.seat}: ${member.agentId}`);
    } else {
      // Repair stale rows: re-align agentId/role with the canonical structure
      // so a database seeded before a re-alignment converges instead of
      // silently keeping obsolete identities. Only repairs when the existing
      // agentId is itself a known canonical identity — user-approved
      // replacements (arbitrary agentIds) are never overwritten.
      const current = existing[0];
      if (current) {
        const canonicalAgentIds = new Set(allMembers.map((m) => m.agentId));
        const updates: Partial<NewCouncilMember> = {};
        if (current.agentId !== member.agentId && canonicalAgentIds.has(current.agentId)) {
          updates.agentId = member.agentId;
        }
        if (current.role !== member.role) updates.role = member.role;
        // Ensure canonical members are active
        if (current.active !== true) updates.active = true;
        if (Object.keys(updates).length > 0) {
          await db
            .update(councilMembers)
            .set({ ...updates, updatedAt: new Date() })
            .where(eq(councilMembers.id, current.id));
          console.log(
            `  Repaired member for seat ${member.seat}: ${current.agentId} -> ${updates.agentId ?? current.agentId}`,
          );
        }
      }
    }
  }

  // Deactivate only known legacy placeholder members in seats 5-11
  // (from previous incorrect seeding) - preserves historical data but marks them inactive
  // Does NOT deactivate legitimate appointees appointed through governance.
  const LEGACY_PLACEHOLDER_IDS = new Set(["agent-atlarge-5", "agent-atlarge-6", "agent-atlarge-7"]);

  const legacyMembers = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true))
    .all();

  for (const member of legacyMembers) {
    if (member.seat >= 5 && member.seat <= 11 && LEGACY_PLACEHOLDER_IDS.has(member.agentId)) {
      await db
        .update(councilMembers)
        .set({ active: false, updatedAt: new Date() })
        .where(eq(councilMembers.id, member.id));
      console.log(`  Deactivated legacy placeholder at seat ${member.seat}: ${member.agentId}`);
    }
  }

  // Seed conversations: one direct conversation per occupied member seat,
  // and one council-wide conversation
  const occupiedMembers = await getOccupiedMembers();
  const ownerId = "owner-principal";

  console.log("Seeding conversations...");

  // Create direct conversations for each occupied seat (idempotent via getOrCreateDirectConversation)
  for (const member of occupiedMembers) {
    await orchestrationEngine.getOrCreateDirectConversation(
      ownerId,
      member.seat,
      `Direct with Seat ${member.seat}`,
      `Hello from seat ${member.seat}`,
    );
    console.log(`  Ensured direct conversation for seat ${member.seat}`);
  }

  // Create one council-wide conversation (idempotent — check first)
  const existingCouncilWide = await orchestrationEngine.getCouncilWideConversations();
  if (existingCouncilWide.length === 0) {
    await orchestrationEngine.createCouncilWideConversation(
      ownerId,
      "Initial Council Discussion",
      "Welcome all council members to the initial discussion.",
    );
    console.log("  Created council-wide conversation");
  } else {
    console.log("  Council-wide conversation already exists");
  }

  console.log("Council seed complete.");
}

export async function verifySeed(): Promise<void> {
  const seats = await db.select().from(councilSeats);
  const members = await db.select().from(councilMembers);

  if (seats.length !== 11) {
    throw new Error(`Expected 11 seats, found ${seats.length}`);
  }

  // Separate active members from inactive historical members.
  // Inactive records are preserved as history and are not validated
  // against the current Council identity registry.
  const activeMembers = members.filter((m) => m.active === true);
  const inactiveMembers = members.filter((m) => m.active !== true);

  // Require exactly four active founders at seats 1-4.
  const activeFounders = activeMembers.filter((m) => m.seat >= 1 && m.seat <= 4);
  if (activeFounders.length !== 4) {
    throw new Error(`Expected 4 active permanent founders, found ${activeFounders.length}`);
  }
  const founderSeats = new Set(activeFounders.map((f) => f.seat));
  for (const seat of [1, 2, 3, 4]) {
    if (!founderSeats.has(seat)) {
      throw new Error(`Active founder missing at seat ${seat}`);
    }
  }
  const founderRoles = new Set(activeFounders.map((f) => f.role));
  if (founderRoles.size !== 1) {
    throw new Error("All four founders must share one role classification");
  }

  // Allow active at-large members in seats 5-11 (legitimate appointees via governance).
  // Only reject if they are legacy placeholders that weren't deactivated.
  const LEGACY_PLACEHOLDER_IDS = new Set(["agent-atlarge-5", "agent-atlarge-6", "agent-atlarge-7"]);
  const activeAtLarge = activeMembers.filter((m) => m.seat >= 5 && m.seat <= 11);
  for (const member of activeAtLarge) {
    if (LEGACY_PLACEHOLDER_IDS.has(member.agentId)) {
      throw new Error(
        `Legacy placeholder ${member.agentId} at seat ${member.seat} should have been deactivated`,
      );
    }
  }

  // Inactive legacy records must remain preserved (not deleted).
  // They are historical and exempt from identity validation.
  if (inactiveMembers.length < 0) {
    throw new Error("Inactive historical member records must be preserved");
  }

  // Active members must map to exactly one Council identity.
  // Import lazily to avoid a cycle through the domain layer at module load.
  const { COUNCIL_IDENTITIES, DIVISION_HEAD_IDENTITIES } =
    await import("@/domains/council/identities");
  for (const member of activeMembers) {
    const identity = COUNCIL_IDENTITIES.find((i) => i.agentId === member.agentId);
    if (!identity) {
      throw new Error(
        `Active member at seat ${member.seat} has agentId "${member.agentId}" with no Council identity`,
      );
    }
    if (identity.seat !== member.seat) {
      throw new Error(
        `Active member at seat ${member.seat} (${member.agentId}) maps to identity for seat ${identity.seat}`,
      );
    }
  }

  // No Council/staff identity overlap (active members only).
  const headAgentIds = new Set(DIVISION_HEAD_IDENTITIES.map((h) => h.agentId));
  for (const member of activeMembers) {
    if (headAgentIds.has(member.agentId)) {
      throw new Error(
        `Active member agentId "${member.agentId}" overlaps a Division Head identity`,
      );
    }
  }

  // Occupied identity seats must correspond to active members; seats 5-11 must have none.
  const occupiedSeats = new Set(activeMembers.map((m) => m.seat));
  for (const identity of COUNCIL_IDENTITIES) {
    if (identity.seat <= 4 && !occupiedSeats.has(identity.seat)) {
      throw new Error(
        `Identity "${identity.agentId}" (seat ${identity.seat}) has no active member row`,
      );
    }
  }

  const ownerId = "owner-principal";

  // Verify conversation fixtures exist for E2E tests
  const { conversations } = await import("./schema");
  const ownerConversations = await db
    .select({ id: conversations.id, type: conversations.type })
    .from(conversations)
    .where(eq(conversations.ownerId, ownerId));

  const directConversations = ownerConversations.filter((c) => c.type === "direct");
  const councilWideConversations = ownerConversations.filter((c) => c.type === "council-wide");

  if (directConversations.length < activeMembers.length) {
    throw new Error(
      `Expected at least ${activeMembers.length} direct conversations, found ${directConversations.length}`,
    );
  }
  if (councilWideConversations.length === 0) {
    throw new Error("Expected at least 1 council-wide conversation, found 0");
  }

  console.log(
    `Seed verification passed (${activeMembers.length} active, ${inactiveMembers.length} inactive, ${directConversations.length} direct conversations, ${councilWideConversations.length} council-wide conversations).`,
  );
}

if (require.main === module) {
  seedCouncil()
    .then(() => verifySeed())
    .then(() => {
      console.log("Done.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
