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
  },
  {
    seat: 2,
    role: "permanent-founder",
    agentId: "agent-virgil-abloh",
    termStart: new Date("2025-06-01"),
  },
  {
    seat: 3,
    role: "permanent-founder",
    agentId: "agent-shawn-stussy",
    termStart: new Date("2025-06-01"),
  },
  {
    seat: 4,
    role: "permanent-founder",
    agentId: "agent-kwon-ji-yong",
    termStart: new Date("2025-06-01"),
  },
];

const REPLACEABLE_MEMBERS: Omit<NewCouncilMember, "id" | "createdAt" | "updatedAt">[] = [
  {
    seat: 5,
    role: "at-large",
    agentId: "agent-atlarge-5",
    termStart: new Date("2025-06-01"),
    termEnd: new Date("2100-01-01"),
  },
  {
    seat: 6,
    role: "at-large",
    agentId: "agent-atlarge-6",
    termStart: new Date("2025-06-01"),
    termEnd: new Date("2100-01-01"),
  },
  {
    seat: 7,
    role: "at-large",
    agentId: "agent-atlarge-7",
    termStart: new Date("2025-06-01"),
    termEnd: new Date("2100-01-01"),
  },
  // Seats 8, 9, 10, 11 are vacant - no members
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

  // Occupied seats: 4 permanent founders + 3 replaceable = 7 total members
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

  console.log("Council seed complete.");
}

export async function verifySeed(): Promise<void> {
  const seats = await db.select().from(councilSeats);
  const members = await db.select().from(councilMembers);

  if (seats.length !== 11) {
    throw new Error(`Expected 11 seats, found ${seats.length}`);
  }

  const vacantSeatsWithMembers = members.filter((m) => m.seat >= 8);
  if (vacantSeatsWithMembers.length > 0) {
    throw new Error("Vacant seats 8-11 must not have member records");
  }

  // All four founders must have equal status.
  const founders = members.filter((m) => m.seat >= 1 && m.seat <= 4);
  if (founders.length !== 4) {
    throw new Error(`Expected 4 permanent founders, found ${founders.length}`);
  }
  const founderRoles = new Set(founders.map((f) => f.role));
  if (founderRoles.size !== 1) {
    throw new Error("All four founders must share one role classification");
  }

  // Every occupied member must map to exactly one Council identity.
  // Import lazily to avoid a cycle through the domain layer at module load.
  const { COUNCIL_IDENTITIES, DIVISION_HEAD_IDENTITIES } =
    await import("@/domains/council/identities");
  for (const member of members) {
    const identity = COUNCIL_IDENTITIES.find((i) => i.agentId === member.agentId);
    if (!identity) {
      throw new Error(
        `Member at seat ${member.seat} has agentId "${member.agentId}" with no Council identity`,
      );
    }
    if (identity.seat !== member.seat) {
      throw new Error(
        `Member at seat ${member.seat} (${member.agentId}) maps to identity for seat ${identity.seat}`,
      );
    }
  }

  // No Council/staff identity overlap.
  const headAgentIds = new Set(DIVISION_HEAD_IDENTITIES.map((h) => h.agentId));
  for (const member of members) {
    if (headAgentIds.has(member.agentId)) {
      throw new Error(`Member agentId "${member.agentId}" overlaps a Division Head identity`);
    }
  }

  // Occupied identity seats must correspond to members; seats 8-11 must have none.
  const occupiedSeats = new Set(members.map((m) => m.seat));
  for (const identity of COUNCIL_IDENTITIES) {
    if (identity.seat <= 7 && !occupiedSeats.has(identity.seat)) {
      throw new Error(`Identity "${identity.agentId}" (seat ${identity.seat}) has no member row`);
    }
  }

  console.log("Seed verification passed.");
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
