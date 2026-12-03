import { divisionRepository } from "@/domains/divisions/repository";
import type { DivisionId } from "@/domains/divisions/types";
import { NextResponse } from "next/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const roster = await divisionRepository.getRoster(id as DivisionId);

  if (!roster) {
    return NextResponse.json({ error: "Division not found" }, { status: 404 });
  }

  return NextResponse.json({ roster });
}
