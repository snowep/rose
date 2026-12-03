# Architecture Decision Records (ADR)

> **Status:** Authoritative. docs/architecture/decisions/ is the ADR log.
> **Last updated:** 2026-12-03

---

## ADR Index

| ADR                                       | Title                                                      | Status   | Date       |
| ----------------------------------------- | ---------------------------------------------------------- | -------- | ---------- |
| [ADR-001](adr-001-framework-selection.md) | Framework: Next.js 15 App Router + React 19 + TypeScript   | Accepted | 2026-12-03 |
| [ADR-002](adr-002-ui-library.md)          | UI Library: Material UI v6                                 | Accepted | 2026-12-03 |
| [ADR-003](adr-003-theming.md)             | Theming: Dark-only MVP, CSS Variables                      | Accepted | 2026-12-03 |
| [ADR-004](adr-004-database-direction.md)  | Database: SQLite + Drizzle ORM (Phase 2)                   | Accepted | 2026-12-03 |
| [ADR-005](adr-005-runtime-integration.md) | Runtime: Claude Code CLI Subprocess (No MCP/Hermes)        | Accepted | 2026-12-03 |
| [ADR-006](adr-006-testing-strategy.md)    | Testing: Vitest + Playwright + axe-core                    | Accepted | 2026-12-03 |
| [ADR-007](adr-007-ci-cd.md)               | CI/CD: GitHub Actions with pnpm, Node 24                   | Accepted | 2026-12-03 |
| [ADR-008](adr-008-atomic-design.md)       | Component Architecture: Atomic Design                      | Accepted | 2026-12-03 |
| [ADR-009](adr-009-state-management.md)    | State: Server Components + URL State, Minimal Client State | Accepted | 2026-12-03 |
| [ADR-010](adr-010-api-design.md)          | API: RESTful, Zod Validation, Standard Envelopes           | Accepted | 2026-12-03 |

---

## ADR Template

```markdown
# ADR-XXX: Title

## Status

Proposed | Accepted | Superseded | Deprecated

## Context

What problem are we solving? What forces are at play?

## Decision

What did we decide? Be specific.

## Alternatives Considered

What else was evaluated? Why rejected?

## Consequences

### Positive

- Benefit 1
- Benefit 2

### Negative

- Trade-off 1
- Trade-off 2

### Neutral

- Implication 1

## Related

- ADR-XXX
- PRD.md section X
- DESIGN.md section Y
```
