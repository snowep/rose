import { NextRequest, NextResponse } from "next/server";

export interface Principal {
  id: string;
  type: "owner" | "council_member" | "system";
}

// Explicit allowlist of local hostnames for the single-user, loopback-only
// V1 deployment. Prevents CSRF from any origin on any port/scheme.
const ALLOWED_LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

/**
 * Assert that a state-changing request originates from an allowed local host
 * and that the Origin matches the actual request origin (scheme + host + port).
 * Rejects cross-origin browser requests (CSRF protection).
 *
 * For the current single-user, loopback-only deployment, only local hostnames
 * are allowed. Requests without an Origin header are rejected for mutations.
 *
 * Does not trust X-Forwarded-Host / X-Forwarded-Proto unless a trusted reverse
 * proxy is configured to overwrite them.
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");

  if (!origin) {
    throw new Error("Missing origin header");
  }

  let originUrl: URL;

  try {
    originUrl = new URL(origin);
  } catch {
    throw new Error("Invalid origin header");
  }

  const requestUrl = request.nextUrl;

  if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
    throw new Error("Invalid origin protocol");
  }

  if (!ALLOWED_LOCAL_HOSTS.has(originUrl.hostname)) {
    throw new Error("Origin host is not allowed");
  }

  if (originUrl.origin !== requestUrl.origin) {
    throw new Error("Origin does not match request origin");
  }

  const hostHeader = request.headers.get("host");

  if (!hostHeader) {
    throw new Error("Missing host header");
  }

  let hostUrl: URL;

  try {
    hostUrl = new URL(`${requestUrl.protocol}//${hostHeader}`);
  } catch {
    throw new Error("Invalid host header");
  }

  if (!ALLOWED_LOCAL_HOSTS.has(hostUrl.hostname)) {
    throw new Error("Request host is not allowed");
  }

  if (hostUrl.host !== requestUrl.host) {
    throw new Error("Host does not match request URL");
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
export async function requirePrincipal(request: NextRequest): Promise<Principal> {
  const method = request.method.toUpperCase();

  if (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") {
    assertSameOrigin(request);
  }

  return {
    id: "owner-principal",
    type: "owner",
  };
}

export function errorResponse(message: string, status: number): NextResponse<{ error: string }> {
  return NextResponse.json({ error: message }, { status });
}
