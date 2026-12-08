# Rose — API Contracts

> **Status:** Authoritative. docs/architecture/api-contracts.md defines API conventions.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. API Conventions

### 1.1 Base URL

- **Development:** `http://localhost:3000/api`
- **Production:** `https://<domain>/api`
- **Versioning:** MVP unversioned (`/api/`); `/api/v1/` reserved for future.

### 1.2 HTTP Methods

| Method   | Purpose                        | Idempotent |
| -------- | ------------------------------ | ---------- |
| `GET`    | Retrieve resource(s)           | Yes        |
| `POST`   | Create resource, invoke action | No         |
| `PATCH`  | Partial update                 | Yes        |
| `DELETE` | Remove resource                | Yes        |

### 1.3 Headers

| Header         | Required         | Description                               |
| -------------- | ---------------- | ----------------------------------------- |
| `Content-Type` | Yes (POST/PATCH) | `application/json`                        |
| `Accept`       | Yes              | `application/json`                        |
| `X-Request-ID` | No               | Client-generated UUID for tracing         |
| `If-Match`     | Conditional      | ETag for optimistic concurrency (Phase 2) |

### 1.4 Query Parameters

- **Pagination:** `page` (1-based), `limit` (default 20, max 100)
- **Filtering:** `filter[field]=value` (e.g., `filter[divisionId]=engineering`)
- **Sorting:** `sort=field` or `sort=-field` for descending
- **Search:** `q=term` (full-text where supported)

---

## 2. Response Envelope

### 2.1 Success (2xx)

```typescript
interface ApiResponse<T> {
  data: T;
  meta: {
    timestamp: string; // ISO 8601
    requestId: string; // UUID v4
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}
```

### 2.2 Error (4xx/5xx)

```typescript
interface ApiErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
    details?: ValidationErrorDetail[];
  };
  meta: {
    timestamp: string;
    requestId: string;
  };
}

type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

interface ValidationErrorDetail {
  field: string;
  message: string;
  code: string; // Zod error code
  received?: unknown;
}
```

---

## 3. Endpoint Catalog (MVP)

### 3.1 Health

```
GET /api/health
```

**Response:** `200 OK`

```json
{
  "data": {
    "name": "Rose",
    "status": "ok",
    "version": "0.1.0",
    "environment": "development",
    "timestamp": "2026-12-03T12:00:00.000Z"
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

### 3.2 Council

```
GET    /api/council/members
GET    /api/council/members/:id
POST   /api/council/sessions
GET    /api/council/sessions
GET    /api/council/sessions/:id
PATCH  /api/council/sessions/:id
POST   /api/council/sessions/:id/motions
POST   /api/council/sessions/:id/vote
GET    /api/council/decisions
GET    /api/council/decisions/:id
GET    /api/council/claude-code/status
```

#### 3.2.1 Claude Code connection status

`GET /api/council/claude-code/status` reports whether the Claude Code CLI
runtime is installed and usable, based on `claude --version` (availability)
and a trivial `claude -p` probe (usability). No model invocation is performed.

Response: `200 OK`

```json
{
  "installed": true,
  "usable": true,
  "version": "1.52.0",
  "error": null,
  "errorType": null,
  "lastCheckedAt": "2026-12-08T10:00:00.000Z"
}
```

- `installed` — the `claude` executable resolves.
- `usable` — the CLI executes a prompt successfully (includes authentication).
- `version` — output of `claude --version`, when installed.
- `error` / `errorType` — classified failure reason when not usable
  (`unavailable`, `auth`, `permission`, `timeout`, `execution`).
- `lastCheckedAt` — ISO 8601 timestamp of the check.

The frontend derives `connected` (`installed && usable`) /
`disconnected` / `connecting` / `null` from this endpoint and never
fabricates a connected state from version alone.

### 3.3 Divisions

```
GET    /api/divisions
GET    /api/divisions/:id
GET    /api/divisions/:id/specialists
GET    /api/divisions/:id/specialists/:id
PATCH  /api/divisions/:id/specialists/:id
GET    /api/divisions/:id/tasks
```

### 3.4 Agents

```
GET    /api/agents
GET    /api/agents/:id
POST   /api/agents/:id/invoke
GET    /api/agents/:id/conversations
GET    /api/agents/:id/conversations/:id
```

### 3.5 Tasks

```
GET    /api/tasks
POST   /api/tasks
GET    /api/tasks/:id
PATCH  /api/tasks/:id
POST   /api/tasks/:id/assign
POST   /api/tasks/:id/delegate
POST   /api/tasks/:id/approve
POST   /api/tasks/:id/reject
GET    /api/tasks/:id/artifacts
```

### 3.6 Memory

```
GET    /api/memory/decisions
GET    /api/memory/knowledge
GET    /api/memory/artifacts
GET    /api/memory/search?q=term
```

### 3.7 Governance

```
GET    /api/governance/policies
POST   /api/governance/policies
GET    /api/governance/approvals
PATCH  /api/governance/approvals/:id
GET    /api/governance/audit
```

### 3.8 Analytics

```
GET    /api/analytics/council
GET    /api/analytics/divisions
GET    /api/analytics/specialists
GET    /api/analytics/memory
```

---

## 4. Validation and Error Response Conventions

### 4.1 Request Validation

- Every endpoint defines a Zod schema in `src/app/api/**/schemas.ts`
- Schema validates: `body`, `query params`, `route params`
- On failure: `400 VALIDATION_ERROR` with `details` array

### 4.2 Common Error Scenarios

| Scenario               | Code               | HTTP | Details                             |
| ---------------------- | ------------------ | ---- | ----------------------------------- |
| Invalid JSON           | `VALIDATION_ERROR` | 400  | Parse error                         |
| Missing required field | `VALIDATION_ERROR` | 400  | Field path + expected type          |
| Invalid enum value     | `VALIDATION_ERROR` | 400  | Field + allowed values              |
| Resource not found     | `NOT_FOUND`        | 404  | Resource type + ID                  |
| Duplicate unique field | `CONFLICT`         | 409  | Field + conflicting value           |
| Optimistic lock failed | `CONFLICT`         | 409  | Current version                     |
| Rate limit exceeded    | `RATE_LIMITED`     | 429  | Retry-After header                  |
| Internal server error  | `INTERNAL_ERROR`   | 500  | Logged; no internal details exposed |

---

## 5. Authentication and Authorization Boundaries

### 5.1 MVP (Phase 1)

- **No authentication** — local-only application
- All endpoints accessible
- Principal identity implicit (single user)

### 5.2 Phase 2+

- **Session-based auth** — Principal signs in via Claude Code OAuth
- **Role-based access** — Principal, Council, Division Head, Specialist
- **Resource-level permissions** — Division isolation, task ownership

```typescript
// Phase 2+ auth context (attached to request)
interface AuthContext {
  principalId: string;
  roles: ("principal" | "council-chair" | "division-head" | "specialist")[];
  divisionId?: DivisionId;
  agentId?: string; // If acting as agent
}
```

---

## 6. Versioning Strategy

| Phase       | Strategy                                                               |
| ----------- | ---------------------------------------------------------------------- |
| **MVP**     | Unversioned `/api/` — breaking changes allowed                         |
| **Phase 2** | `/api/v1/` — semantic versioning; v1 frozen at Phase 2 release         |
| **Future**  | `/api/v2/` for breaking changes; 12-month support for previous version |

**Rules:**

- Additive changes (new fields, new endpoints) = non-breaking
- Removing fields, changing types, removing endpoints = breaking
- Deprecation header: `Sunset: <date>` on deprecated endpoints

---

## 7. Rate Limiting (Phase 2+)

| Tier                 | Limit                     | Scope          |
| -------------------- | ------------------------- | -------------- |
| **Global**           | 1000 req/min              | Per IP         |
| **Authenticated**    | 5000 req/min              | Per Principal  |
| **Agent invocation** | 10 concurrent             | Per agent      |
| **Claude Code API**  | Respects Anthropic limits | Backend queues |

---

## 8. Request/Response Examples

### 8.1 Create Task

```bash
POST /api/tasks
Content-Type: application/json

{
  "title": "Implement Council Chamber UI",
  "description": "Build 11-seat visualization with real-time voting",
  "divisionId": "engineering",
  "priority": "high",
  "acceptanceCriteria": [
    "Renders 11 seats in ellipse",
    "Shows voting state per seat",
    "Founder approval tools functional"
  ],
  "dueAt": "2026-12-10T23:59:59.000Z"
}
```

**Response:** `201 Created`

```json
{
  "data": {
    "id": "task-uuid",
    "title": "Implement Council Chamber UI",
    "status": "backlog",
    "divisionId": "engineering",
    "createdAt": "2026-12-03T12:00:00.000Z"
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

### 8.2 Invoke Agent

```bash
POST /api/agents/research-lead/invoke
Content-Type: application/json

{
  "taskId": "task-uuid",
  "input": {
    "spec": "Verify MUI v9 compatibility with Next.js 15",
    "context": ["PRD.md", "DESIGN.md"]
  },
  "timeoutMs": 300000
}
```

**Response:** `200 OK`

```json
{
  "data": {
    "status": "completed",
    "artifacts": [
      { "id": "art-1", "name": "migration-guide.md", "path": "...", "mimeType": "text/markdown" }
    ],
    "summary": "Found 3 breaking changes; documented migration steps",
    "durationMs": 45000
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

---

## 9. WebSocket / Server-Sent Events (Phase 2+)

| Channel                            | Events                              | Auth               |
| ---------------------------------- | ----------------------------------- | ------------------ |
| `/api/council/sessions/:id/stream` | `vote`, `motion`, `speech`, `close` | Council members    |
| `/api/tasks/:id/stream`            | `status`, `artifact`, `comment`     | Assignee, reporter |
| `/api/governance/approvals/stream` | `requested`, `approved`, `rejected` | Approvers          |

---

## 10. Cross-References

- **ADR-010** (API design decisions)
- **docs/architecture/data-model.md** (Entity schemas)
- **docs/architecture/overview.md** §6 (API communication)
- **PRD.md** §13 (Security — no secrets in responses)

---

_End of API Contracts. This document is authoritative for API implementation._
