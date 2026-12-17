# Rose — System Architecture Overview

> **Status:** Authoritative. docs/architecture/ is authoritative for technical architecture.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. System boundaries

```text
┌─────────────────────────────────────────────────────────────────┐
│                        ROSE APPLICATION                          │
│  ┌──────────────────┐  ┌──────────────────┐  ┌────────────────┐ │
│  │   Frontend       │  │   Backend        │  │   Runtime      │ │
│  │   (Next.js 15)   │  │   (App Router    │  │   (Claude      │ │
│  │                  │  │    API Routes)   │  │    Code CLI)   │ │
│  │  - App Router    │  │  - /api/health   │  │  - Subprocess  │ │
│  │  - React 19      │  │  - /api/council  │  │  - spawn/abort │ │
│  │  - MUI 9         │  │  - /api/divisions│  │  - JSON I/O    │ │
│  │  - Atomic Design │  │  - /api/startup  │  │                │ │
│  │  - Server/Client │  │                  │  │                │ │
│  │    Components    │  │                  │  │                │ │
│  └────────┬─────────┘  └────────┬─────────┘  └───────┬────────┘ │
│           │                     │                    │          │
│           └─────────────────────┼────────────────────┘          │
│                                 ▼                               │
│                    ┌────────────────────────┐                   │
│                    │   Persistence Layer    │                   │
│                    │   SQLite + Drizzle ORM │                   │
│                    │   (rose.db, migrations)│                   │
│                    └────────────────────────┘                   │
└─────────────────────────────────────────────────────────────────┘
```

**Network boundary:** Backend binds to `127.0.0.1` only (`next dev --hostname 127.0.0.1`). No public URL; no external exposure except Anthropic via `claude` CLI using the Principal's auth.

---

## 2. Persistence layer (implemented)

Rose uses **SQLite + Drizzle ORM** (not Phase 1 filesystem).

- **Database file:** `rose.db` (path resolved via `src/db/config.ts`)
- **Schema:** `src/db/schema.ts` — council_seats, council_members, conversations, conversation_participants, messages, executions, council_sessions, agenda_items, proposals, votes, decisions, dissents, candidates, appointment_audit
- **Migrations:** `drizzle/0000–0016.sql`, registered in `drizzle/meta/_journal.json`, snapshots in `drizzle/meta/`
- **Migration process:** `drizzle-kit generate` produces no new migration (schema stable); `drizzle/meta/0016_snapshot.json` matches current `src/db/schema.ts`
- **Initialization:** `src/db/index.ts` runs `migrate()` with `PRAGMA foreign_keys = OFF` around the migrator (rebuilds safe), then re-enables enforcement after
- **Foreign keys:** `council_members.seat → council_seats.seat` (RESTRICT); `candidates.proposed_seat → council_seats.seat` (RESTRICT); conversation/message/execution cascade on conversation delete

---

## 3. Domain modules (implemented vs planned)

| Domain              | Implemented? | Location                                             | Notes                                                                                                                     |
| ------------------- | ------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Council**         | ✅           | `src/domains/council/`                               | sessions, members, voting, decisions, governance rules, orchestration, Claude Code runtime adapter, persistent repository |
| **Divisions**       | ⚠️ Partial   | `src/domains/divisions/`                             | types + in-memory repository; no DB tables; `/divisions/[id]` UI implemented                                              |
| **Agents**          | ⏳ Planned   | —                                                    | types exist; no service/repository/API                                                                                    |
| **Memory**          | ⏳ Planned   | —                                                    | types exist; no persistence                                                                                               |
| **Tasks**           | ⏳ Planned   | —                                                    | types exist; no persistence/API                                                                                           |
| **Governance**      | ⚠️ Partial   | `src/domains/council/governance-service.ts`          | replacement rules, quorum, approvals; candidates/appointment audit implemented; policy engine planned                     |
| **Analytics**       | ⏳ Planned   | —                                                    | no implementation                                                                                                         |
| **Runtime adapter** | ✅           | `src/domains/council/runtime/claude-code-adapter.ts` | `claude` CLI subprocess; availability/auth/usability checks; staged termination                                           |

**Domain rules:** Each domain owns its types, service interface, and repository interface. Services contain pure business logic. Repositories are interfaces; implementations live in `src/domains/council/persistent-repository.ts` (SQLite) or in-memory. Domains do not import each other.

---

## 4. Claude Code subprocess adapter (current)

- **Location:** `src/domains/council/runtime/claude-code-adapter.ts`
- **Invocation:** `claude -p <prompt>` via `child_process.spawn`; configurable executable path (bare `"claude"` resolves via PATH)
- **Environment:** minimal allowlist (`PATH`, `HOME`, `USERPROFILE`/`SystemRoot` on Windows, `CLAUDE_CODE_NON_INTERACTIVE=1`, `CLAUDE_CONFIG_DIR`, `TMPDIR`/`TEMP`/`TMP`); credential variables `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` are forwarded only when present in Rose's own environment, never synthesized. No other environment is inherited. Rose does not persist credential values in its database.
- **Availability check:** `claude --version` (bounded timeout); proves installation, not authentication
- **Authentication check:** `claude auth status` under minimal env
- **Usability check:** real `claude -p "Hello"` prompt; user-initiated via `POST /api/council/claude-code/verify-usability` (30s rate limit); result cached for status polls
- **Lifecycle:** `settled` flag so exactly one resolution wins (no timeout/abort/close race); staged termination `SIGTERM` → grace → `SIGKILL`; `ENOENT` classified as `unavailable`; executable path validated before spawn
- **Error classification:** `unavailable`, `auth`, `permission`, `timeout`, `execution`, `cancelled`, `identity` — persisted to `executions.error_type`

### Streaming (`invokeStreaming`)

- **Streaming invocation:** `invokeStreaming(adapterInput, onChunk)` emits stdout chunks incrementally via `onChunk` callback with sequential `chunkIndex` values
- **Event bus:** `src/domains/council/streaming-execution-events.ts` — in-memory buffer per execution, replay-after-chunk-index for SSE reconnection, terminal state delivery to late-joining subscribers, automatic cleanup when no subscribers remain
- **Orchestration integration:** `startStreamingExecution` with `onChunk`, `subscribeToExecutionStream`, `getExecutionTerminalState`, `getExecutionLastChunkIndex`, `clearExecutionStream`, `clearExecutionStreamIfEmpty`
- **SSE transport:** `GET /api/council/conversations/:conversationId/executions/:executionId/stream` (contract in api-contracts.md §4.9) — reads `Last-Event-ID` for reconnection, streams `data:` events to frontend

---

## 5. Process lifecycle, recovery and execution persistence

- **Duplicate prevention:** `startExecutionFromMessage` inserts atomically; on unique violation returns existing record (no select-then-insert race). Partial unique DB index on `(member_id, triggering_message_id) WHERE status IN ('queued','running')`.
- **Execution tracking:** invocation promise tracked in `inFlightExecutions`; `awaitExecution` awaits via tracked promise or DB polling (survives restart); unexpected errors persist terminal `failed` row instead of leaving executions queued forever.
- **Cancellation:** access check — rejects cancellation when conversation missing or not active.
- **Recovery:** `resumeInterruptedDiscussions()` resumes from persisted SQLite state; marks stuck `running` executions as failed; resumes discussion turn loop for `running` discussions.
- **Sanitization:** all client-facing error messages free of member IDs, seat numbers, agent IDs.

---

## 6. Frontend and backend responsibilities

### Frontend (Next.js App Router)

- **Rendering:** Server Components by default; Client Components only for interactivity
- **Routing:** File-based via `src/app/`; dynamic routes for entities (`/council/[sessionId]`, `/divisions/[id]`)
- **State:** Server Components + URL state (search params); client state via `useState`/`useReducer` only for UI
- **Data fetching:** Server Components call backend API routes directly (same process); no separate API client layer
- **Styling:** MUI v9 with CSS variables; theme in `src/theme/`; dark mode per DESIGN.md

### Backend (Next.js API Routes)

- **Location:** `src/app/api/**/route.ts`
- **Responsibilities:** request validation (Zod schemas), business logic orchestration (delegates to domain services), response formatting, authentication/authorization (same-origin principal), rate limiting (Phase 2+)
- **Not responsible for:** direct database access (uses domain services), HTML rendering

---

## 7. Phase status

| Phase     | Name                                 | Status      |
| --------- | ------------------------------------ | ----------- |
| **0**     | Foundation                           | ✅ Complete |
| **V1-1**  | Runtime connectivity                 | ✅ Complete |
| **V1-2**  | Execution & conversation reliability | ✅ Complete |
| **V1-2b** | Streaming execution & SSE transport  | ✅ Complete |
| **V1-3+** | Memory, Tasks, Governance, Analytics | ⏳ Planned  |

The outdated "Phase 1: Filesystem → Phase 2: SQLite + Drizzle" boundary no longer applies; SQLite + Drizzle is already implemented. Streaming (`invokeStreaming` + SSE) is implemented with dedicated test coverage.

---

## 8. Cross-References

- **PRD.md** — Functional requirements
- **DESIGN.md** — UI/UX specifications
- **docs/architecture/decisions/** — ADRs
- **docs/architecture/data-model.md** — Entities, relationships, migration history
- **docs/architecture/api-contracts.md** — API conventions, schemas
- **docs/vibecoding/coding-standards.md** — Implementation standards
- **docs/security/security-model.md** — Security architecture, localhost boundary
- **docs/security/permissions-model.md** — Three-layer access control

_End of Architecture Overview. This document is authoritative._
