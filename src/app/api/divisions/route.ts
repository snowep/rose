import { divisionRepository } from "@/domains/divisions/repository";
import { NextResponse } from "next/server";

export async function GET() {
  const divisions = await divisionRepository.getDivisions();
  return NextResponse.json({ divisions });
}
