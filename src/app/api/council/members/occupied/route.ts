import { COUNCIL_IDENTITIES } from "@/domains/council/identities";
import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextResponse } from "next/server";

interface OccupiedMember {
  seat: number;
  name: string;
  title: string;
  role: "permanent-founder" | "at-large";
  agentId: string;
}

export async function GET() {
  const members = await orchestrationEngine.getOccupiedMembers();

  const occupiedMembers: OccupiedMember[] = members.map((member) => {
    const identity = COUNCIL_IDENTITIES.find((i) => i.agentId === member.agentId);
    return {
      seat: member.seat,
      name: identity?.name ?? `Seat ${member.seat}`,
      title: identity?.title ?? "Council Member",
      role: member.role,
      agentId: member.agentId,
    };
  });

  return NextResponse.json({ members: occupiedMembers });
}
