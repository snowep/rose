import { db } from "@/db";
import { councilMembers, councilSeats } from "@/db/schema";
import { councilService } from "@/domains/council/service";
import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

async function seedMembers(): Promise<void> {
  // council_members.seat references council_seats.seat: seats must exist first.
  for (let i = 1; i <= 11; i++) {
    await db
      .insert(councilSeats)
      .values({
        seat: i,
        isPermanent: i <= 4,
        role: i <= 4 ? ("permanent-founder" as const) : ("at-large" as const),
      })
      .onConflictDoNothing()
      .run();
  }
  for (let i = 1; i <= 4; i++) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: i,
        role: "permanent-founder",
        agentId: `agent-founder-${i}`,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
      })
      .onConflictDoNothing()
      .run();
  }
  for (let i = 5; i <= 11; i++) {
    await db
      .insert(councilMembers)
      .values({
        id: randomUUID(),
        seat: i,
        role: "at-large",
        agentId: `agent-member-${i}`,
        termStart: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        active: true,
      })
      .onConflictDoNothing()
      .run();
  }
}

function memberAgentIds(members: { agentId: string; role: string }[]): string[] {
  return members.map((m) => m.agentId);
}

describe("P1-04: Council quorum from actual attendance", () => {
  beforeAll(async () => {
    await seedMembers();
  });

  beforeEach(async () => {
    // clean up nothing; session IDs are unique per test
  });

  it("founder session: quorum requires 4 attending founders", async () => {
    const members = await councilService.getAllMembers();
    const founders = members.filter((m) => m.role === "permanent-founder");
    const sessionId = randomUUID();
    await councilService.conveneSession([], "initial-founder-seating", sessionId);
    const sessionBefore = await councilService.getSession(sessionId);
    expect(sessionBefore?.participants.length).toBe(4); // auto-added as attendees with leftAt null
    expect(sessionBefore?.participants.every((p) => p.leftAt === null)).toBe(true);

    // Remove one founder - they depart
    const founderToRemove = memberAgentIds(founders)[0]!;
    await councilService.removeSessionParticipant(sessionId, founderToRemove, "council_member");

    const sessionAfterLeave = await councilService.getSession(sessionId);
    // Participant row is preserved (audit history) but marked as left
    expect(sessionAfterLeave?.participants.length).toBe(4);
    const departed = sessionAfterLeave?.participants.find((p) => p.agentId === founderToRemove);
    expect(departed).toBeDefined(); // row preserved
    expect(departed?.leftAt).not.toBeNull();

    // Start and complete - quorum should be false (only 3 attending founders)
    await councilService.startSession(sessionId);
    const completed = await councilService.completeSession(sessionId);
    expect(completed?.quorumAchieved).toBe(false);
  });

  it("founder session: quorum achieved with 4 attending founders", async () => {
    const sessionId = randomUUID();
    await councilService.conveneSession([], "initial-founder-seating", sessionId);
    await councilService.startSession(sessionId);
    const completed = await councilService.completeSession(sessionId);
    expect(completed?.quorumAchieved).toBe(true);
  });

  it("ordinary session: quorum requires 6 attending members", async () => {
    const members = await councilService.getAllMembers();
    const attendees = members.slice(0, 6); // 4 founders + 2 at-large
    const sessionId = randomUUID();
    await councilService.conveneSession([], "ordinary", sessionId);
    for (const agentId of memberAgentIds(attendees)) {
      await councilService.addSessionParticipant(sessionId, agentId, "council_member");
    }
    // One departs -> 5 attending
    const departedAgent = attendees[5]!.agentId;
    await councilService.removeSessionParticipant(sessionId, departedAgent, "council_member");

    await councilService.startSession(sessionId);
    const completed = await councilService.completeSession(sessionId);
    expect(completed?.quorumAchieved).toBe(false); // 5 attendees < 6
  });

  it("ordinary session: quorum achieved with 6 attending members", async () => {
    const members = await councilService.getAllMembers();
    const attendees = members.slice(0, 6); // 4 founders + 2 at-large
    const sessionId = randomUUID();
    await councilService.conveneSession([], "ordinary", sessionId);
    for (const agentId of memberAgentIds(attendees)) {
      await councilService.addSessionParticipant(sessionId, agentId, "council_member");
    }
    await councilService.startSession(sessionId);
    const completed = await councilService.completeSession(sessionId);
    expect(completed?.quorumAchieved).toBe(true); // 6 attendees >= 6
  });

  it("adding a participant does not automatically count as present until attendance is recorded (leftAt null)", async () => {
    const members = await councilService.getAllMembers();
    const agentId = members[4]!.agentId; // at-large seat 5
    const sessionId = randomUUID();
    await councilService.conveneSession([], "ordinary", sessionId);
    await councilService.addSessionParticipant(sessionId, agentId, "council_member");
    const session = await councilService.getSession(sessionId);
    const participant = session?.participants.find((p) => p.agentId === agentId);
    expect(participant).toBeDefined();
    expect(participant?.leftAt).toBeNull(); // present = leftAt is null
    // Departure preserves history
    await councilService.removeSessionParticipant(sessionId, agentId, "council_member");
    const after = await councilService.getSession(sessionId);
    const afterParticipant = after?.participants.find((p) => p.agentId === agentId);
    expect(afterParticipant).toBeDefined(); // row preserved
    expect(afterParticipant?.leftAt).not.toBeNull(); // departure recorded
  });
});
