# ADR-004: Database Direction — SQLite + Drizzle ORM (Phase 2)

## Status

Accepted

## Context

Rose needs persistent storage for:

- Council sessions, decisions, members
- Division structure, specialists, tasks
- Agent conversations, memory, artifacts
- Governance policies, audit logs
- Analytics snapshots

Phase 1 uses filesystem (JSON/Markdown) for rapid iteration. Phase 2 requires a structured database.

## Decision

**Phase 2:** SQLite with **Drizzle ORM**.

- Local file: `rose.db` in project root (gitignored)
- Drizzle for type-safe queries, migrations, schema definition
- No ORM overhead; SQL-like API; excellent TypeScript inference

## Alternatives Considered

| Option              | Verdict                                               |
| ------------------- | ----------------------------------------------------- |
| Prisma              | Heavier; codegen step; slower cold starts             |
| TypeORM             | Decorator-based; less type-safe                       |
| Raw SQL + pg        | No TypeScript integration; manual mapping             |
| PostgreSQL (local)  | Overkill for single-user local app; Docker dependency |
| IndexedDB / browser | Server-side persistence needed                        |

## Consequences

### Positive

- Zero-config local database
- Drizzle Studio for visual inspection
- Migrations versioned in repo
- Easy migration to PostgreSQL if cloud sync needed

### Negative

- SQLite concurrency limits (acceptable: single-user local)
- No native enum support (use CHECK constraints)

### Neutral

- Phase 1 filesystem code will be replaced (planned rewrite)

## Related

- PRD.md §12 (Data ownership)
- docs/architecture/data-model.md (Schema design)
- ADR-005 (Runtime integration — file artifacts in Phase 1)
