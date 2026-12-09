import { claudeCodeRuntime } from "@/domains/council/runtime";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/council/claude-code/status
 *
 * Reports whether the Claude Code runtime is installed (`claude --version`)
 * and authenticated (`claude auth status`). No model invocation is performed.
 */
export async function GET() {
  const lastCheckedAt = new Date().toISOString();

  const result = await claudeCodeRuntime.isUsable();

  return NextResponse.json({
    installed: result.available,
    authenticated: result.usable,
    version: result.version,
    error: result.error,
    lastCheckedAt,
    // Safe diagnostics for comparing Rose's execution context with the
    // terminal's authenticated environment. No secrets or credentials are
    // exposed.
    osUser: result.osUser,
    homeDirectoryResolved: result.homeDirectoryResolved,
    configDirectoryResolved: result.configDirectoryResolved,
    executableFound: result.executableFound,
  });
}
