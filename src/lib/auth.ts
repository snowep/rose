import { NextRequest, NextResponse } from "next/server";

export interface Principal {
  id: string;
  type: "owner" | "council_member" | "system";
}

/**
 * Assert that a state-changing request originates from the same origin.
 * Rejects cross-origin browser requests (CSRF protection).
 * Non-browser clients without an Origin header are allowed because the
 * server is bound to 127.0.0.1 (see package.json start script).
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!host) {
    throw new Error("Missing host header");
  }

  if (!origin) {
    return;
  }

  try {
    const originUrl = new URL(origin);
    const hostName = host.split(":")[0];
    if (originUrl.hostname !== hostName) {
      throw new Error("Origin does not match host");
    }
  } catch {
    throw new Error("Invalid origin header");
  }
}

/**
 * Derive the authenticated principal from the request.
 *
 * Rose is bound to 127.0.0.1 and does not expose its API to external users.
 * Until a real session/auth mechanism is implemented, the principal is the
 * well-known local owner principal. Caller-supplied identity fields
 * (proposerId, voterId, actorId, nominatorId, etc.) are never trusted — the
 * acting principal is derived on the server.
 *
 * For state-changing methods (POST/PUT/PATCH/DELETE), also enforces a
 * same-origin check to protect against browser-originated CSRF requests.
 */
export async function requirePrincipal(request?: NextRequest): Promise<Principal> {
  if (request) {
    const method = request.method;
    if (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") {
      assertSameOrigin(request);
    }
  }
  return { id: "owner-principal", type: "owner" };
}

export function errorResponse(message: string, status: number): NextResponse<{ error: string }> {
  return NextResponse.json({ error: message }, { status });
}
