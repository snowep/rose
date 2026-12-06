# Rose — System Architecture Overview

> **Status:** Authoritative. docs/architecture/ is authoritative for technical architecture.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. System Boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│                        ROSE APPLICATION                          │
│  ┌──────────────────┐  ┌──────────────────┐  ┌────────────────┐ │
│  │   Frontend       │  │   Backend        │  │   Runtime      │ │
│  │   (Next.js 15)   │  │   (App Router    │  │   (Claude      │ │
│  │                  │  │    API Routes)   │  │    Code CLI)   │ │
│  │  - App Router    │  │                  │  │                │ │
│  │  - React 19      │  │  - /api/health   │  │  - Subprocess  │ │
│  │  - MUI 9         │  │  - /api/council  │  │  - Subprocess  │ │
│  │  - Atomic Design │  │  - /api/divisions│  │  - JSON I/O    │ │
│  │  - Client/Server │  │  - /api/agents   │  │  - File-based  │ │
│  │    Components    │  │  - /api/tasks    │  │    artifacts   │ │
│  └────────┬─────────┘  └────────┬─────────┘  └───────┬────────┘ │
│           │                     │                    │          │
│           └─────────────────────┼────────────────────┘          │
│                                 ▼                               │
│                    ┌────────────────────────┐                   │
│                    │   Persistence Layer    │                   │
│                    │   (Phase 1: Filesystem │                   │
│                    │    Phase 2: SQLite +   │                   │
│                    │    Drizzle ORM)        │                   │
│                    └────────────────────────┘                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Frontend and Backend Responsibilities

### Frontend (Next.js App Router)

- **Rendering:** Server Components by default; Client Components only for interactivity.
- **Routing:** File-based via `src/app/`; dynamic routes for entities (`/council/[sessionId]`, `/agents/[agentId]`).
- **State:** React Server Components + URL state (search params); client state via `useState`/`useReducer` only for UI.
- **Data fetching:** Server Components call backend API routes directly (same process); no separate API client layer.
- **Styling:** MUI v9 with CSS variables; theme in `src/theme/`.

### Backend (Next.js API Routes)

- **Location:** `src/app/api/**/route.ts`
- **Responsibilities:**
  - Request validation (Zod schemas)
  - Business logic orchestration (delegates to domain services)
  - Response formatting (standardized envelopes)
  - Authentication/authorization (Phase 2+)
  - Rate limiting (Phase 2+)
- **Not responsible for:** Direct database access (uses domain services), HTML rendering.

---

## 3. Domain Modules

```
src/
  domains/
    council/           # Council sessions, members, voting, decisions
      types.ts
      service.ts
      repository.ts    # Interface; impl in infrastructure/
    divisions/         # Division structure, heads, specialists, capacity
      types.ts
      service.ts
      repository.ts
    agents/            # Agent registry, profiles, invocation, conversations
      types.ts
      service.ts
      repository.ts
    memory/            # Decision log, knowledge base, artifacts, search
      types.ts
      service.ts
      repository.ts
    tasks/             # Task lifecycle, assignment, tracking, approvals
      types.ts
      service.ts
      repository.ts
    governance/        # Policies, approval queues, audit log, escalations
      types.ts
      service.ts
      repository.ts
    analytics/         # Metrics computation, dashboards, exports
      types.ts
      service.ts
      repository.ts
```

**Domain rules:**

- Each domain owns its types, service interface, and repository interface.
- Services contain **pure business logic** — no HTTP, no DB, no framework code.
- Repositories are **interfaces** — implementations live in `src/infrastructure/`.
- Domains **do not import each other** — cross-domain via application services or events.

---

## 4. Database Boundaries

| Phase        | Technology                             | Scope                                                                         |
| ------------ | -------------------------------------- | ----------------------------------------------------------------------------- |
| **Phase 1**  | Filesystem (JSON/Markdown) + In-memory | Council sessions, agent registry, tasks, decisions — all as files in `.rose/` |
| **Phase 2**  | SQLite + Drizzle ORM                   | All domains; migrations versioned; local file `rose.db`                       |
| **Phase 3+** | PostgreSQL (optional cloud sync)       | Multi-device, federation                                                      |

**Phase 1 filesystem structure (`.rose/`):**

```
.rose/
  council/
    sessions/
    members/
    decisions/
  divisions/
    engineering/
    research/
    design/
    operations/
    strategy/
    governance/
  agents/
    registry.json
    conversations/
  memory/
    decisions/
    knowledge/
    artifacts/
  tasks/
  governance/
    policies/
    audit.log
  analytics/
    snapshots/
```

---

## 5. Claude Code Runtime Integration Boundary

```
┌──────────────────┐     JSON over stdin/stdout      ┌─────────────────┐
│  Rose Backend    │ ───────────────────────────────► │  Claude Code    │
│  (API Routes)    │ ◄─────────────────────────────── │  CLI Process    │
└──────────────────┘     Structured Response           └─────────────────┘
        │                                                      │
        │  Invocation Protocol                                 │
        ▼                                                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Agent Invocation Request                                           │
│  {                                                                  │
│    "agentId": "research-lead",                                      │
│    "task": { "id": "task-123", "spec": "...", "context": [...] },  │
│    "timeoutMs": 300000,                                             │
│    "workingDir": "/project/rose/.rose/agents/research-lead"        │
│  }                                                                  │
└─────────────────────────────────────────────────────────────────────┘
```

**Integration rules:**

- **No MCP, no Hermes, no custom protocol** — direct `claude` subprocess.
- **Structured I/O only** — JSON request → JSON response. No streaming for MVP.
- **Working directory isolation** — each agent gets a dedicated `.rose/agents/<id>/` directory.
- **Artifact exchange** — files written to working directory; backend reads results.
- **Rate limiting** — backend queues invocations; respects Anthropic limits.
- **Authentication** — uses Principal's `claude` auth (no separate credentials).

---

## 6. API Communication

### Conventions

- **RESTful** resource-oriented endpoints.
- **Versioning:** `/api/v1/` prefix (future); MVP uses `/api/` unversioned.
- **Methods:** GET (query), POST (create), PATCH (partial update), DELETE (remove).
- **No PUT** — full replacement not used.

### Request/Response Envelope

```typescript
// Success
{ "data": T, "meta": { "timestamp": "ISO8601", "requestId": "uuid" } }

// Error
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] }, "meta": {...} }
```

### Validation

- **Input:** Zod schemas per endpoint (defined in `src/app/api/**/schemas.ts`).
- **Output:** TypeScript types inferred from service return types.

---

## 7. Event and Execution Lifecycle

### Agent Task Execution

```
1. Principal/UI creates Task → POST /api/tasks
2. Backend validates, assigns to specialist → Task status: ASSIGNED
3. Backend invokes agent via Claude Code CLI → Task status: RUNNING
4. Agent writes artifacts to working directory
5. Agent returns structured result (JSON) → Backend parses
6. Backend stores artifacts, updates Task → Task status: COMPLETED / FAILED
7. If approval required → Governance queue → Approver reviews → APPROVED/REJECTED
8. Task status: CLOSED (with audit trail)
```

### Council Session

```
1. Chair/Principal convenes session → POST /api/council/sessions
2. Members notified (in-app; Phase 2: email/push)
3. Session opens → Real-time updates via Server-Sent Events (Phase 2)
4. Motions proposed, debated, voted
5. Decision recorded → Immutable log entry
6. Session closes → Minutes generated, archived
```

---

## 8. Security Boundaries

| Boundary                    | Enforcement                                                     |
| --------------------------- | --------------------------------------------------------------- |
| **Principal ↔ Backend**     | Local-only (Phase 1); Session auth (Phase 2)                    |
| **Backend ↔ Claude Code**   | Subprocess isolation; working dir per agent; no shell injection |
| **Domain ↔ Infrastructure** | Repository interfaces; no direct DB in services                 |
| **Division isolation**      | Service-layer checks; repository filters by division            |
| **Audit log**               | Append-only; governance service only writer                     |

---

## 9. Testing Architecture

| Layer             | Tool                  | Scope                                                                  |
| ----------------- | --------------------- | ---------------------------------------------------------------------- |
| **Unit**          | Vitest                | Domain services, utilities, validation schemas                         |
| **Integration**   | Vitest                | API routes → services → repository (in-memory impl)                    |
| **E2E**           | Playwright            | Full user flows: Council session, task delegation, governance approval |
| **Contract**      | Vitest                | API request/response schemas; repository interface compliance          |
| **Accessibility** | axe-core (Playwright) | WCAG 2.1 AA on all pages                                               |
| **Visual**        | Playwright (optional) | Snapshot comparison for critical UI                                    |

**Test data:** Fixtures in `tests/fixtures/`; factories for domain entities.

---

## 10. Cross-References

- **PRD.md** — Functional requirements
- **DESIGN.md** — UI/UX specifications
- **docs/architecture/decisions/** — ADRs
- **docs/architecture/data-model.md** — Entities, relationships
- **docs/architecture/api-contracts.md** — API conventions, schemas
- **docs/vibecoding/coding-standards.md** — Implementation standards

---

_End of Architecture Overview. This document is authoritative._
