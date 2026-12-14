import { db } from "@/db";
import { councilMembers } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { isPermanentFounderSeat } from "./constants";
import { mapDbCouncilMember } from "./mappers";
import type { CouncilMember, CouncilSeatNumber } from "./types";

export async function getFounderMembers(): Promise<CouncilMember[]> {
  const rows = await db.select().from(councilMembers).where(eq(councilMembers.active, true));
  return rows
    .filter((r) => isPermanentFounderSeat(r.seat as CouncilSeatNumber))
    .map(mapDbCouncilMember);
}

export async function getMemberBySeat(seat: number): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(and(eq(councilMembers.seat, seat), eq(councilMembers.active, true)))
    .limit(1);
  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}

export async function getMemberById(id: string): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(and(eq(councilMembers.id, id), eq(councilMembers.active, true)))
    .limit(1);
  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}

export async function getMemberByAgentId(agentId: string): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(and(eq(councilMembers.agentId, agentId), eq(councilMembers.active, true)))
    .limit(1);
  const row = rows[0];
  return row ? mapDbCouncilMember(row) : null;
}

export async function getOccupiedMembers(): Promise<CouncilMember[]> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true))
    .orderBy(asc(councilMembers.seat));
  return rows.map(mapDbCouncilMember);
}
