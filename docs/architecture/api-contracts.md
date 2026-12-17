# Rose — API Contracts

> **Status:** Authoritative. docs/architecture/api-contracts.md defines API conventions for implemented endpoints.
> **Last updated:** 2026-12-15
> **Version:** 0.1.0

---

## 1. Network boundary and base URL

### 1.1 Base URL

| Environment     | URL                                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Development** | `http://127.0.0.1:3000/api`                                                                                                         |
| **Production**  | Not applicable — Rose is a local-only single-user application; it binds to `127.0.0.1` and does not expose a public production URL. |

The dev and start scripts bind to `127.0.0.1` only (`next dev --hostname 127.0.0.1`, `next start --hostname 127.0.0.1`). No external hosts are reachable through the app's API surface.

### 1.2 Versioning

MVP is unversioned (`/api/`); `/api/v1/` is **reserved for future work** and is not implemented. Any mention of `/api/v1/` in this document is a planned capability, not an existing feature.

---

## 2. Same-origin protections

All mutating and stateful endpoints enforce same-origin semantics via `requirePrincipal()`:

- Requests from origins outside the allowed loopback set (`127.0.0.1`, `localhost`, `::1`) are rejected with `403 Forbidden`.
- The Origin/host header is compared against the request hostname after loopback-hostname normalization (e.g. `127.0.0.1` ↔ `localhost`).
- Read-only endpoints (e.g. `GET /api/health`) are exempt from origin enforcement so health probes from localhost tooling work.

Read-only endpoints do not require origin validation; mutating endpoints (POST/PUT/DELETE) require principal resolution and same-origin check.

---

## 3. Response conventions

Implemented endpoints return native JSON objects directly — there is **no universal `data`/`meta` envelope** in the MVP codebase. Each endpoint documents its own response shape below. Errors return a JSON body with an `error` field and the appropriate HTTP status code (`400`, `403`, `404`, `409`, `429`, `500`, `504`).

Error responses are sanitized: raw diagnostics (executable paths, stderr, command output, member IDs, seat numbers) are never exposed to clients.

---

## 4. Endpoint catalog (implemented)

### 4.1 Health

| Method | Path          | Description                                                                                                     |
| ------ | ------------- | --------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/health` | Readiness probe; reports database state and returns `200` when `council_members` is queryable, `503` otherwise. |

**Response shape (200):**

```json
{
  "name": "Rose",
  "status": "ok",
  "version": "0.1.0",
  "environment": "development",
  "database": "ready",
  "timestamp": "2026-12-15T15:00:00.000Z"
}
```

**Response shape (503):** Same shape with `"status": "initializing"` and `"database": "initializing"`.

---

### 4.2 Council — members, seats, sessions

| Method   | Path                                            | Description                                                                                                                                                                 |
| -------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/council/members`                          | List all active council members. Response: `{ members: CouncilMember[] }`                                                                                                   |
| `GET`    | `/api/council/members/occupied`                 | List occupied seats with member identity (seat, name, title, role, agentId). Response: `{ members: OccupiedMember[] }`                                                      |
| `GET`    | `/api/council/seats`                            | List all 11 council seats with occupancy and assigned member. Response: `{ seats: { seat, occupied, member }[] }`                                                           |
| `GET`    | `/api/council/sessions`                         | List all council sessions. Response: `{ sessions: CouncilSession[] }`                                                                                                       |
| `POST`   | `/api/council/sessions`                         | Convene a new council session (requires principal + same-origin). Body: `{ agenda: AgendaItem[], sessionType?, sessionId? }`. Response `201`: `{ session: CouncilSession }` |
| `GET`    | `/api/council/sessions/:sessionId`              | Get a single session. Response: `{ session: CouncilSession }`                                                                                                               |
| `PUT`    | `/api/council/sessions/:sessionId`              | Perform a session action (`start`                                                                                                                                           | `complete` | `cancel`). Body: `{ action, quorumAchieved? }`. Response: `{ session }` |
| `GET`    | `/api/council/sessions/:sessionId/transcript`   | Get session transcript messages. Response: `{ messages }`                                                                                                                   |
| `GET`    | `/api/council/sessions/:sessionId/participants` | List participants for a session. Response: `{ participants: SessionParticipant[] }`                                                                                         |
| `POST`   | `/api/council/sessions/:sessionId/participants` | Add a participant to a session (requires principal + same-origin). Response `201`: `{ participant }`                                                                        |
| `DELETE` | `/api/council/sessions/:sessionId/participants` | Remove/depart a participant (records `leftAt` for audit). Requires principal + same-origin. Response: `{ ok: true }`                                                        |

---

### 4.3 Council — Claude Code runtime status

| Method | Path                                        | Description                                                                                                                                                                                                       |
| ------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/council/claude-code/status`           | Three-tier runtime readiness: `installed` (CLI found), `authenticated` (OAuth valid), `executionReady` (last verification run). No model-consuming probe is executed on automatic polls.                          |
| `POST` | `/api/council/claude-code/verify-usability` | User-initiated real `claude -p` verification (30s rate limit per server process). Response includes `installed`, `authenticated`, `executionReady`, `verified`, `verifiedAt`, and sanitized public error message. |

**Response shape (200):**

```json
{
  "installed": true,
  "authenticated": true,
  "executionReady": true,
  "verified": true,
  "error": null,
  "errorType": null,
  "sanitizedError": null,
  "verifiedAt": "2026-12-15T15:00:00.000Z"
}
```

- `installed` — `claude` executable resolves on disk (`claude --version`).
- `authenticated` — OAuth authentication valid (`claude auth status`).
- `executionReady` — last `verifyUsability()` invocation result; not recomputed on every poll.
- `verified` — UI distinguisher: `true` when `executionReady` is true.
- `error` / `errorType` — classified failure reason when not usable (`unavailable`, `auth`, `permission`, `timeout`, `execution`, `cancelled`, `concurrent`, `rate-limited`); fixed public message only, no raw diagnostics.
- `sanitizedError` — same fixed public message; never executable paths or raw stderr.
- `verifiedAt` — timestamp when verification was performed.

**Response shape (429):** `{ error: string, errorType: "rate-limited" \| "concurrent" }` — rate limit (30s per server process) or concurrent request in flight.

---

### 4.4 Council — conversations and messages

| Method | Path                                                  | Description                                                                                                                                                             |
| ------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/council/conversations`                          | List conversations. Response: `{ conversations }`                                                                                                                       |
| `POST` | `/api/council/conversations`                          | Create a direct or council-wide conversation (requires principal + same-origin). Response `201`: `{ conversation }`                                                     |
| `GET`  | `/api/council/conversations/:conversationId/messages` | Message history for a conversation, newest first. Supports `?limit=N`. Response: `{ messages }`                                                                         |
| `POST` | `/api/council/conversations/:conversationId/messages` | Post a message and optionally dispatch the responding member execution. Body: `{ content, targetMemberId?, awaitResponse? }`. Response `201`: `{ message, execution? }` |

---

### 4.5 Council — discussions, executions, governance

| Method | Path                                | Description                                                                                 |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET`  | `/api/council/discussions`          | List discussions. Response: `{ discussions }`                                               |
| `POST` | `/api/council/discussions`          | Create a discussion. Response: `{ discussion }`                                             |
| `PUT`  | `/api/council/discussions`          | Restart/update a discussion. Response: `{ discussion }`                                     |
| `GET`  | `/api/council/executions`           | List executions. Response: `{ executions }`                                                 |
| `POST` | `/api/council/executions`           | Record a new execution. Response: `{ execution }`                                           |
| `PUT`  | `/api/council/executions`           | Update an execution record. Response: `{ execution }`                                       |
| `POST` | `/api/council/executions/:id/retry` | Retry a failed execution. Response: `{ execution }`                                         |
| `GET`  | `/api/council/governance`           | Governance proposal/vote state. Response: `{ proposals? votes? }`                           |
| `POST` | `/api/council/governance`           | Submit a governance action (requires principal + same-origin). Response `201`: `{ result }` |

---

### 4.6 Council — candidates

| Method | Path                                   | Description                                                                                     |
| ------ | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET`  | `/api/council/candidates`              | List council member candidates. Response: `{ candidates }`                                      |
| `POST` | `/api/council/candidates`              | Create a candidate proposal (requires principal + same-origin). Response `201`: `{ candidate }` |
| `GET`  | `/api/council/candidates/:candidateId` | Get a candidate. Response: `{ candidate }`                                                      |
| `PUT`  | `/api/council/candidates/:candidateId` | Update candidate state (e.g. accept/reject). Response: `{ candidate }`                          |

---

### 4.7 Divisions

| Method | Path                        | Description                                                  |
| ------ | --------------------------- | ------------------------------------------------------------ |
| `GET`  | `/api/divisions`            | List all organizational divisions. Response: `{ divisions }` |
| `GET`  | `/api/divisions/:id/roster` | Get division roster/specialists. Response: `{ roster }`      |

---

### 4.8 Startup

| Method | Path           | Description                                                                              |
| ------ | -------------- | ---------------------------------------------------------------------------------------- |
| `POST` | `/api/startup` | Application startup initialization. Requires principal + same-origin. Response: `{ ok }` |

---

### 4.9 SSE Streaming — Execution output

|| Method | Path | Description |
| ------ | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET` | `/api/council/conversations/:conversationId/executions/:executionId/stream` | Server-sent events stream for an execution's stdout chunks. Requires principal + same-origin. Reads `Last-Event-ID` header for reconnection replay. Streams `data:` events with JSON payloads (`{ chunk, chunkIndex, isFinal, status? }`). Terminal event has `isFinal: true`. |

**SSE event format:** Each event is a `data:` line followed by a JSON object:

| Field        | Type    | Description                                                               |
| ------------ | ------- | ------------------------------------------------------------------------- |
| `chunk`      | string  | stdout text chunk (empty string on terminal event)                        |
| `chunkIndex` | number  | sequential, zero-based chunk index                                        |
| `isFinal`    | boolean | `true` on terminal event (process exit)                                   |
| `status`     | string? | terminal execution status (`completed`, `failed`, `cancelled`, `timeout`) |

**Reconnection semantics:** Client sends `Last-Event-ID: <lastChunkIndex>`; server replays all buffered chunks with `chunkIndex > <lastChunkIndex>`, then the terminal state if present. New chunks arriving after subscription are streamed live.

**Authorization:** Same-origin check via `requirePrincipal()`. Conversation ownership is enforced: the caller must be a participant in the conversation owning the execution.

**Disconnect handling:** Server-side subscriber cleanup via `clearExecutionStreamIfEmpty` — stream state (buffer + terminal state) is cleared when terminal state exists and no subscribers remain.

---

## 5. Endpoints NOT implemented (removed from catalog)

The following endpoint families appear in older drafts but have **no route handlers** in the current source tree and are not part of MVP:

- `/api/agents/**` — agent registry/invoke/conversations not implemented
- `/api/tasks/**` — task lifecycle not implemented
- `/api/memory/**` — memory/decision-log/KB search not implemented
- `/api/governance/policies|approvals|audit` — not implemented under this path
- `/api/analytics/**` — analytics not implemented
- `/api/divisions/:id/specialists|specialists/:id|tasks` — division specialist/task endpoints not implemented

These are listed in §8 as planned future capabilities.

---

## 6. Status codes used

| Code  | Meaning                                                  |
| ----- | -------------------------------------------------------- |
| `200` | Successful GET/PUT response                              |
| `201` | Successful POST creation                                 |
| `400` | Invalid JSON body, missing required field, invalid enum  |
| `403` | Same-origin violation or sender not a participant        |
| `404` | Resource not found                                       |
| `409` | Session not in expected state (scheduled/active)         |
| `429` | Usability verification rate-limited or already in flight |
| `500` | Unhandled server error                                   |
| `503` | Health endpoint: database not yet ready                  |
| `504` | Execution await timed out (30s cap)                      |

---

## 7. Authentication and authorization (MVP)

- **No multi-user authentication.** Single Principal operates locally.
- `requirePrincipal()` validates Origin/host and resolves the implicit Principal identity; it is **not** a multi-user RBAC gate.
- All mutating endpoints require a valid principal and same-origin request.
- Future organizational RBAC (roles, division isolation, task ownership) is planned for post-MVP and is **not** implemented.

---

## 8. Future versioned API (planned, not implemented)

| Item                                      | Status      | Notes                                                                                                           |
| ----------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------- |
| `/api/v1/` base path                      | Planned     | Reserved for future semantic versioning; v1 frozen at future release                                            |
| `Sunset` deprecation header               | Planned     | On deprecated endpoints                                                                                         |
| ETag / `If-Match` optimistic concurrency  | Planned     | Phase 2+                                                                                                        |
| Pagination query params (`page`, `limit`) | Planned     | Not yet wired                                                                                                   |
| SSE streams (`/stream` channels)          | Implemented | Execution output streaming via `GET /api/council/council/:executionId/stream` with `Last-Event-ID` reconnection |

---

## 9. Cross-References

- **docs/architecture/overview.md** §6 (API communication)
- **docs/security/security-model.md** (local-only boundary, same-origin)
- **docs/security/permissions-model.md** (three-layer security)
- **PRD.md** §13 (Security — no secrets in responses)
- **docs/architecture/data-model.md** (entity schemas)

_End of API Contracts. This document is authoritative for implemented endpoints._
