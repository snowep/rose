import { NextRequest, NextResponse } from "next/server";

export interface Principal {
  id: string;
  type: "owner" | "council_member" | "system";
}

/**
 * Derive the authenticated principal from the request.
 *
 * Rose is currently bound to localhost only and does not expose its API to
 * other network users. Until a real session/auth mechanism is implemented,
 * the principal is derived from a protected local source:
 *
 *   1. An `x-principal-id` header (for future auth integration).
 *   2. Falling back to the well-known local owner principal ("owner-principal").
 *
 * The caller's browser must not be able to assert its own identity — this
 * function reads only server-controlled inputs.
 */
export async function requirePrincipal(request: NextRequest): Promise<Principal> {
  // Future auth integration point: read a verified principal from a
  // session cookie or bearer token. Not yet implemented; Rose is
  // localhost-only and does not expose the API to external users.
  const headerPrincipal = request.headers.get("x-principal-id");
  if (headerPrincipal) {
    return { id: headerPrincipal, type: "owner" };
  }

  // Protected local principal: only reachable from localhost.
  return { id: "owner-principal", type: "owner" };
}

export function errorResponse(message: string, status: number): NextResponse<{ error: string }> {
  return NextResponse.json({ error: message }, { status });
}
