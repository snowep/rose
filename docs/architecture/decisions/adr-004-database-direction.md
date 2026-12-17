# ADR-004: Database Direction — SQLite + Drizzle ORM (Implemented)

## Status

Accepted — Implemented

## Context

Rose needs persistent storage for:

- Council sessions, decisions, members
- Division structure, specialists, tasks
- Agent conversations, memory, artifacts
- Governance policies, audit logs
- Analytics snapshots

SQLite with Drizzle ORM was selected as the persistence layer and is now fully implemented (migrations `drizzle/0000–0016`, schema in `src/db/schema.ts`, initialized via `src/db/index.ts`).

## Decision

**SQLite with Drizzle ORM** — implemented in V1, not deferred to Phase 2.

- Local file: `rose.db` in project root (gitignored), path resolved via `src/db/config.ts`
- Drizzle for type-safe queries, migrations, schema definition
- No ORM overhead; SQL-like API; excellent TypeScript inference
- Migration process: `drizzle-kit generate` produces no new migration (schema stable); `drizzle/meta/0016_snapshot.json` matches current `src/db/schema.ts`
- Foreign keys: `council_members.seat → council_seats.seat` (RESTRICT); `candidates.proposed_seat → council_seats.seat` (RESTRICT); conversation/message/execution cascade on conversation delete
- Initialization runs `migrate()` with `PRAGMA foreign_keys = OFF` around the migrator (table-rebuild safe), then re-enables enforcement after

## Alternatives Considered

| Option               | Verdict                                               |
| -------------------- | ----------------------------------------------------- |
| Prisma               | Heavier; codegen step; slower cold starts             |
| TypeORM              | Decorator-based; less type-safe                       |
| Raw SQL + pg         | No TypeScript integration; manual mapping             |
| PostgreSQL (local)   | Overkill for single-user local app; Docker dependency |
| IndexedDB / browser  | Server-side persistence needed                        |
| Filesystem (Phase 1) | Replaced by SQLite/Drizzle; no filesystem persistence |

## Consequences

### Positive

- Zero-config local database
- Drizzle Studio for visual inspection
- Migrations versioned in repo
- Easy migration to PostgreSQL if cloud sync needed
- Foreign key enforcement for referential integrity

### Negative

- SQLite concurrency limits (acceptable: single-user local)
- No native enum support (use CHECK constraints)

## Related

- PRD.md §12 (Data ownership)
- docs/architecture/data-model.md (Schema design)
- ADR-005 (Runtime integration — Claude Code CLI subprocess)
