import { assertLocalHost } from "@/lib/auth";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * Central Host security boundary applied to every /api/* request.
 *
 * Validates the incoming Host header against the explicitly permitted local
 * hosts before any route handler runs. Independent of per-route Origin
 * validation. Returns a controlled 403 JSON response without leaking internal
 * details.
 */
export function middleware(request: NextRequest): Response {
  if (!request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  try {
    assertLocalHost(request);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Request host is not allowed";
    return NextResponse.json({ error: message }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
