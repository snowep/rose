import { claudeCodeRuntime } from "@/domains/council/runtime";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/council/claude-code/status
 *
 * Reports whether the Claude Code runtime is installed and usable, based on
 * the runtime adapter's availability (`claude --version`) and usability
 * (`claude auth status`) checks. No model invocation is performed.
 */
export async function GET() {
  const lastCheckedAt = new Date().toISOString();

  const result = await claudeCodeRuntime.isUsable();

  return NextResponse.json({
    installed: result.available,
    version: result.version,
    usable: result.usable,
    error: result.error,
    errorType: result.errorType,
    lastCheckedAt,
  });
}
