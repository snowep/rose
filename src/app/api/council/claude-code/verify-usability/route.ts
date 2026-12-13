import { claudeCodeRuntime } from "@/domains/council/runtime";
import { requirePrincipal } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

// Rate limit: one verification per 30 seconds per server process.
// This is an in-memory single-instance limit, not a distributed rate limiter.
// Prevents repeated verification triggers from same-origin API callers.
let lastExecutionAt = 0;
let inFlight = false;

// Fixed public error messages keyed by runtime errorType. Raw diagnostics
// (executable paths, stderr, command output) never leave the server.
const PUBLIC_ERROR_MESSAGES: Record<string, string> = {
  unavailable: "Claude Code CLI is unavailable.",
  auth: "Claude Code authentication is required.",
  permission: "Claude Code execution permission denied.",
  timeout: "Claude Code verification timed out.",
  execution: "Claude Code verification failed.",
  cancelled: "Verification was cancelled.",
};

function publicMessageFor(errorType?: string): string {
  if (!errorType) return "Verification failed.";
  return PUBLIC_ERROR_MESSAGES[errorType] ?? "Verification failed.";
}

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

export async function POST(request: NextRequest) {
  try {
    await requirePrincipal(request);
  } catch {
    return NextResponse.json({ error: "Forbidden request origin" }, { status: 403 });
  }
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

    if (result.error) {
      console.error(
        `[verify-usability] raw diagnostic: errorType=${result.errorType} error=${result.error}`,
      );
    }

    return NextResponse.json({
      installed: result.available,
      authenticated: result.authenticated,
      executionReady: result.executionReady,
      verified: result.executionReady === true, // UI distinguisher: Verified = exec ready
      error: publicMessageFor(result.errorType),
      errorType: result.errorType,
      // Sanitized: fixed public message only; no executable paths, no raw stderr.
      sanitizedError: publicMessageFor(result.errorType),
      // Timestamp of when verification was performed
      verifiedAt: endAt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown verification error";

    console.error(`[verify-usability] unexpected error: ${message}`);

    return NextResponse.json(
      {
        installed: false,
        authenticated: false,
        executionReady: false,
        verified: false,
        error: publicMessageFor("execution"),
        errorType: "execution",
        sanitizedError: publicMessageFor("execution"),
        verifiedAt: new Date().toISOString(),
      },
      { status: 500 },
    );
  } finally {
    inFlight = false;
  }
}
