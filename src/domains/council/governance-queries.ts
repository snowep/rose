import { db } from "@/db";
import { councilMembers } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { isPermanentFounderSeat } from "./constants";
import type { CouncilSeatNumber, CouncilMember } from "./types";
import { mapRawCouncilMember } from "./mappers";

export async function getFounderMembers(): Promise<CouncilMember[]> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true));
  return rows
    .filter((r) => isPermanentFounderSeat(r.seat as CouncilSeatNumber))
    .map((row) => mapRawCouncilMember(row as any));
}

export async function getMemberBySeat(seat: number): Promise<CouncilMember | null> {
  const rows = await db.select().from(councilMembers).where(eq(councilMembers.seat, seat)).limit(1);
  const row = rows[0];
  return row ? mapRawCouncilMember(row as any) : null;
}

export async function getMemberById(id: string): Promise<CouncilMember | null> {
  const rows = await db.select().from(councilMembers).where(eq(councilMembers.id, id)).limit(1);
  const row = rows[0];
  return row ? mapRawCouncilMember(row as any) : null;
}

export async function getMemberByAgentId(agentId: string): Promise<CouncilMember | null> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.agentId, agentId))
    .limit(1);
  const row = rows[0];
  return row ? mapRawCouncilMember(row as any) : null;
}

export async function getOccupiedMembers(): Promise<CouncilMember[]> {
  const rows = await db
    .select()
    .from(councilMembers)
    .where(eq(councilMembers.active, true))
    .orderBy(asc(councilMembers.seat));
  return rows.map((row) => mapRawCouncilMember(row as any));
}
