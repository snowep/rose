import { NextRequest, NextResponse } from "next/server";

export interface Principal {
  id: string;
  type: "owner" | "council_member" | "system";
}

// Explicit allowlist of local hostnames for the single-user, loopback-only
// V1 deployment. Prevents CSRF from any origin on any port/scheme.
// Both IPv4 loopback (127.0.0.1) and the localhost name are allowed.
// Next.js may normalize the request hostname in nextUrl, so comparisons
// treat loopback-equivalent hostnames as the same logical host.
const ALLOWED_LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

/**
 * Canonicalizes a hostname for comparison. All loopback hostnames map to a
 * single canonical value so that 127.0.0.1, localhost, and ::1 are treated
 * as the same logical host rather than requiring exact string equality.
 */
function normalizeHostname(hostname: string): string {
  if (ALLOWED_LOCAL_HOSTS.has(hostname)) {
    return "loopback";
  }
  return hostname;
}

/**
 * Assert that the request's Host header refers to an allowed local host.
 * Applied centrally to every /api/* request (GET, HEAD, and mutations) via
 * middleware. Independent of Origin validation.
 *
 * Does not trust X-Forwarded-Host / X-Forwarded-Proto.
 * Returns a controlled error (caller converts to 403).
 */
export function assertLocalHost(request: NextRequest): void {
  const hostHeader = request.headers.get("host");

  if (!hostHeader) {
    throw new Error("Missing host header");
  }

  let hostUrl: URL;

  try {
    hostUrl = new URL(`${request.nextUrl.protocol}//${hostHeader}`);
  } catch {
    throw new Error("Invalid host header");
  }

  if (!ALLOWED_LOCAL_HOSTS.has(hostUrl.hostname)) {
    throw new Error("Request host is not allowed");
  }

  const requestUrl = request.nextUrl;
  if (hostUrl.port !== requestUrl.port) {
    throw new Error("Host port does not match request URL port");
  }
}

/**
 * Assert that a state-changing request originates from an allowed local host
 * and that the Origin matches the actual request origin (scheme + host + port).
 * Rejects cross-origin browser requests (CSRF protection).
 *
 * For the current single-user, loopback-only deployment, only local hostnames
 * are allowed. Requests without an Origin header are rejected for mutations.
 *
 * The Origin-to-request comparison uses hostname + port with loopback
 * normalization instead of full-origin string equality, because Next.js may
 * normalize nextUrl.hostname (e.g. 127.0.0.1 → localhost) differently from
 * the Origin header sent by the client.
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

  // Origin protocol must match the request protocol.
  if (originUrl.protocol !== requestUrl.protocol) {
    throw new Error("Origin protocol does not match request protocol");
  }

  // Compare hostnames with loopback normalization instead of full origin
  // string equality, to handle Next.js hostname normalization.
  if (normalizeHostname(originUrl.hostname) !== normalizeHostname(requestUrl.hostname)) {
    throw new Error("Origin host does not match request host");
  }

  if (originUrl.port !== requestUrl.port) {
    throw new Error("Origin port does not match request port");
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

  if (hostUrl.port !== requestUrl.port) {
    throw new Error("Host port does not match request URL port");
  }

  if (normalizeHostname(hostUrl.hostname) !== normalizeHostname(requestUrl.hostname)) {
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

/**
 * Resolve the acting Council founder from trusted server-side identity.
 *
 * The acting founder is derived from the FOUNDER_AGENT_ID environment
 * variable, never from client-supplied fields (proposerId, voterId,
 * appointingFounderId, nominatorId). This separates the application owner
 * principal from Council founder identities — all four founders are equal,
 * none is a chair or privileged founder.
 *
 * Caller-supplied identity fields are never trusted as the acting founder.
 * The domain layer validates that the resolved founder is an active permanent
 * founder before authorizing any founder action.
 *
 * Returns null when FOUNDER_AGENT_ID is not configured (no acting founder).
 */
export function requireFounder(): Principal | null {
  const founderAgentId = process.env.FOUNDER_AGENT_ID;

  if (!founderAgentId) {
    return null;
  }

  return {
    id: founderAgentId,
    type: "council_member",
  };
}

export function errorResponse(message: string, status: number): NextResponse<{ error: string }> {
  return NextResponse.json({ error: message }, { status });
}
