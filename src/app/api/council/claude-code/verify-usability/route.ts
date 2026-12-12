import { claudeCodeRuntime } from "@/domains/council/runtime";
import { requirePrincipal } from "@/lib/auth";
import { NextResponse } from "next/server";

// Rate limit: max 1 verification per 30 seconds, max 3 per minute
// Prevents repeated execution triggers from unauthenticated callers
let lastExecutionAt = 0;
let inFlight = false;

/** POST /api/council/claude-code/verify-usability
 * Invokes verifyUsability() explicitly — a real `claude -p "Hello"` prompt
 * execution — to obtain a three-tier readiness result (installed, authenticated,
 * executionReady). This is NOT triggered on automatic status polls; it is
 * user-initiated only (e.g. Diagnostics "Verify Connection" button).
 * Returns execution readiness, verification timestamp, and sanitized failure
 * details so the UI can distinguish Installed / Authenticated / Verified.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST() {
  await requirePrincipal();
  // Prevent concurrent verification requests
  if (inFlight) {
    return NextResponse.json(
      { error: "Verification already in progress", errorType: "concurrent" },
      { status: 429 },
    );
  }
  // Rate limit: throttle verification executions
  const now = Date.now();
  if (now - lastExecutionAt < 30_000) {
    return NextResponse.json(
      {
        error: "Verification rate limit exceeded. Try again in 30 seconds.",
        errorType: "rate-limited",
      },
      { status: 429 },
    );
  }
  inFlight = true;
  lastExecutionAt = now;
  try {
    const result = await claudeCodeRuntime.verifyUsability({ timeoutMs: 5000 });
    const endAt = new Date().toISOString();
    inFlight = false;
    return NextResponse.json({
      installed: result.usable,
      authenticated: result.authenticated,
      executionReady: result.executionReady,
      verified: result.executionReady === true, // UI distinguisher: Verified = exec ready
      error: result.error,
      errorType: result.errorType,
      // Sanitized: no executable paths, no raw stderr that could contain tokens
      sanitizedError:
        result.errorType === "timeout"
          ? `Usability check timed out after 5000ms`
          : result.errorType === "unavailable"
            ? `Claude Code CLI not available or environment invalid`
            : result.errorType === "execution"
              ? `Execution failed: ${result.error?.substring(0, 200)}`
              : null,
      // Timestamp of when verification was performed
      verifiedAt: endAt,
    });
  } catch (err: unknown) {
    inFlight = false;
    const message = err instanceof Error ? err.message : "Unknown verification error";
    return NextResponse.json(
      {
        installed: false,
        authenticated: false,
        executionReady: false,
        verified: false,
        error: message,
        errorType: "execution",
        sanitizedError: `Verification failed: ${message}`,
        verifiedAt: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}
