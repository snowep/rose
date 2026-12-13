import { orchestrationEngine } from "@/domains/council/orchestration";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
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
