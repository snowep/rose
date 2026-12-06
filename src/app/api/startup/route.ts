import { orchestrationEngine } from "@/domains/council/orchestration";
import { NextResponse } from "next/server";

export async function POST() {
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
