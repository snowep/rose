# Rose — Claude Code Instructions

> **Primary entry point for Claude Code sessions.**
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## Quick Start

```bash
# 1. Read this file
# 2. Read detailed instructions
cat docs/vibecoding/CLAUDE.md

# 3. Check current status
cat docs/implementation/current-status.md

# 4. Check blockers
cat docs/implementation/blockers.md

# 5. Run quality gates
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

---

## Project Context

**Rose** = Personal AI command center and agent ecosystem

- 11-seat AI Council
- 6 divisions, 6 Division Heads, 45 specialists
- Persistent memory, task delegation, governance, analytics
- **Runtime:** Claude Code CLI only (no MCP, no Hermes)

**Stack:** Next.js 15 App Router + React 19 + TypeScript strict + MUI 9 + pnpm

---

## Authoritative Documents (Read in Order)

| Document                                  | Purpose                                    |
| ----------------------------------------- | ------------------------------------------ |
| **PRD.md**                                | Product requirements (what to build)       |
| **DESIGN.md**                             | UI/UX specification (how it looks/behaves) |
| **docs/architecture/overview.md**         | System architecture                        |
| **docs/architecture/data-model.md**       | Entities and relationships                 |
| **docs/architecture/api-contracts.md**    | API conventions                            |
| **docs/vibecoding/CLAUDE.md**             | Detailed project instructions              |
| **docs/vibecoding/coding-standards.md**   | TS/React/MUI/Backend standards             |
| **docs/implementation/roadmap.md**        | Phase sequencing                           |
| **docs/implementation/current-status.md** | Live status                                |

---

## Non-Negotiable Constraints

| Constraint     | Rule                                                                        |
| -------------- | --------------------------------------------------------------------------- |
| **Runtime**    | Claude Code subprocess only (`claude` CLI)                                  |
| **Database**   | SQLite + Drizzle ORM implemented (rose.db, migrations `drizzle/0000–0016`). |
| **Frontend**   | Server Components by default; Client Components only for interactivity      |
| **UI Library** | MUI v9 wrapped in atoms; never used directly in features                    |
| **State**      | URL state + local client state only; no global client state                 |
| **TypeScript** | Strict mode; no `any`; no `@ts-ignore`; no unused locals/params             |
| **Git**        | No commits/pushes without explicit user approval                            |

---

## Workflow Before Any Task

1. Read relevant PRD.md + DESIGN.md sections
2. Check ADRs in `docs/architecture/decisions/`
3. Read `docs/vibecoding/coding-standards.md`
4. Fill `docs/vibecoding/phase-execution-template.md`
5. Create todo list with `TodoWrite`

## Workflow After Any Task

1. Run ALL quality gates: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build`
2. Update `docs/implementation/current-status.md`
3. Update affected documentation (PRD, DESIGN, ADR, API contracts)
4. Complete phase execution template

---

## Key Commands

```bash
pnpm dev              # Start dev server (localhost:3000)
pnpm build            # Production build
pnpm test             # Unit + integration (Vitest)
pnpm test:e2e         # E2E (Playwright)
pnpm test:e2e:ui      # E2E with UI
pnpm typecheck        # TypeScript strict check
pnpm lint             # ESLint
pnpm format:check     # Prettier check
pnpm format           # Prettier fix
```

---

## Current Phase

**Phase 0: Foundation — COMPLETE** (2026-12-03)

- App shell, health endpoint, CI, documentation foundation

**V1-1: Runtime connectivity — COMPLETE** (2026-12-15)

- Real authenticated `claude -p` prompt executed end-to-end through Rose's pipeline
- Response persisted in SQLite, survived reload + full restart (execution `514a8aae`, 12,203 ms)
- `GET /api/council/claude-code/status` reports three-tier readiness

**V1-2: Execution & conversation reliability — COMPLETE** (2026-12-08)

- Atomic duplicate prevention, structured errors, execution waiting, cancellation controls, recovery
- Council governance: voting, quorum, candidate approvals implemented

**Next: V1-3+ — Workspace, memory, tasks, analytics**

---

## Escalation

- **Blocker >4 hours:** Escalate to human (Principal)
- **Architectural disagreement:** Create ADR, resolve before coding
- **Security issue:** Immediate human notification
- **Scope creep:** Reference PRD.md, get human approval

---

_This is the primary Claude Code entry point. Detailed instructions in `docs/vibecoding/CLAUDE.md`._
