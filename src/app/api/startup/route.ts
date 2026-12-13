import { orchestrationEngine } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST() {
  await requirePrincipal();
  try {
    const resumed = await orchestrationEngine.startupRecovery();
    return NextResponse.json({ resumed, count: resumed.length });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
