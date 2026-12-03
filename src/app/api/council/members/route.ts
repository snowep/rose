import { councilService } from "@/domains/council/service";
import { NextResponse } from "next/server";

export async function GET() {
  const members = await councilService.getAllMembers();
  return NextResponse.json({ members });
}
