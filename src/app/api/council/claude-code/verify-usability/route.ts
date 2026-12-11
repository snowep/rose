import { claudeCodeRuntime } from "@/domains/council/runtime";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * POST /api/council/claude-code/verify-usability
 *
 * Invokes verifyUsability() explicitly — a real `claude -p "Hello"` prompt
 * execution — to obtain a three-tier readiness result (installed, authenticated,
 * executionReady). This is NOT triggered on automatic status polls; it is
 * user-initiated only (e.g. Diagnostics "Verify Connection" button).
 *
 * Returns execution readiness, verification timestamp, and sanitized failure
 * details so the UI can distinguish Installed / Authenticated / Verified.
 */
export async function POST() {
  try {
    const result = await claudeCodeRuntime.verifyUsability({ timeoutMs: 5000 });

    const endAt = new Date().toISOString();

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
