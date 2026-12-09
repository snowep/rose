import { db } from "@/db";
import { councilMembers } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { isPermanentFounderSeat } from "./constants";
import type { CouncilSeatNumber } from "./types";

export async function getFounderMembers() {
  const rows = await db
    .select({ id: councilMembers.id, agentId: councilMembers.agentId, seat: councilMembers.seat })
    .from(councilMembers)
    .where(eq(councilMembers.active, true));
  return rows.filter((r) => isPermanentFounderSeat(r.seat as CouncilSeatNumber));
}

export async function getMemberBySeat(seat: number) {
  const rows = await db.select().from(councilMembers).where(eq(councilMembers.seat, seat)).limit(1);
  return rows[0] ?? null;
}

export async function getMemberById(id: string) {
  const rows = await db.select().from(councilMembers).where(eq(councilMembers.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getMemberByAgentId(agentId: string) {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.agentId, agentId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getOccupiedMembers() {
  return db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true))
    .orderBy(asc(councilMembers.seat));
}
