import { claudeCodeRuntime } from "@/domains/council/runtime";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/council/claude-code/status
 *
 * Reports the three-tier readiness of the Claude Code runtime:
 *
 * 1. `installed` — CLI executable found on disk (`claude --version`)
 * 2. `authenticated` — authentication valid (`claude auth status`)
 * 3. `executionReady` — real prompt invocation succeeds (`verifyUsability`)
 *
 * Only the availability/authentication checks run on every poll. Execution
 * readiness is reported from the last `verifyUsability()` run, which may be
 * invoked explicitly (e.g. by a user-triggered "verify connection" action)
 * to avoid model-consuming probes on every automatic status poll.
 */
export async function GET() {
  const lastCheckedAt = new Date().toISOString();

  const result = await claudeCodeRuntime.isUsable();

  return NextResponse.json({
    installed: result.available,
    authenticated: result.authenticated ?? result.available,
    executionReady: result.executionReady ?? false,
    usable: result.usable,
    version: result.version,
    error: result.error,
    errorType: result.errorType,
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
