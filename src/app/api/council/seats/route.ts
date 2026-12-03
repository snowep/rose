import { councilService } from "@/domains/council/service";
import { COUNCIL_SEATS } from "@/domains/council/types";
import { NextResponse } from "next/server";

export async function GET() {
  const members = await councilService.getAllMembers();
  const occupiedSeats = new Set(members.map((m) => m.seat));

  const seats = COUNCIL_SEATS.map((seat) => ({
    seat,
    occupied: occupiedSeats.has(seat),
    member: members.find((m) => m.seat === seat) ?? null,
  }));

  return NextResponse.json({ seats });
}
