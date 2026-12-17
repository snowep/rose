# Rose — Claude Code Project Instructions

> **Status:** Authoritative. Root CLAUDE.md is the primary entry point; this file provides detail.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Product Context

**Rose** is a personal AI command center and agent ecosystem with:

- 11-seat AI Council
- 6 divisions, 6 Division Heads, 45 specialists
- Persistent organizational memory
- Task delegation and governance workflows
- Operational dashboards
- **Runtime: Claude Code CLI only** — no MCP, no Hermes

**Repository:** `snowep/rose` | **Package manager:** pnpm | **Node:** 22+ | **Stack:** Next.js 15 App Router + React 19 + TypeScript + MUI 9 + pnpm

---

## 2. Architectural Constraints (Non-Negotiable)

| Constraint     | Rule                                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| **Runtime**    | Claude Code subprocess only (`claude` CLI). No MCP servers, no Hermes Agent, no Anthropic SDK direct calls. |
| **Database**   | SQLite + Drizzle ORM implemented (rose.db, migrations `drizzle/0000–0016`). No filesystem persistence.      |
| **Frontend**   | Next.js 15 App Router. Server Components by default. Client Components only for interactivity.              |
| **UI Library** | MUI v9 with CSS variables. Atomic Design in `src/components/`. No Tailwind, no shadcn/ui.                   |
| **State**      | Server Components + URL state. No global client state (Redux, Zustand, Context for data).                   |
| **API**        | Next.js API Routes (`src/app/api/**`). RESTful. Zod validation. Standard envelopes.                         |
| **Testing**    | Vitest (unit/integration) + Playwright (E2E) + axe-core (a11y). All must pass in CI.                        |
| **TypeScript** | Strict mode. No `any`, no `@ts-ignore`, no unused locals/params.                                            |
| **Git**        | No commits, no pushes, no remote changes without explicit user approval.                                    |

---

## 3. Coding Conventions

### 3.1 TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals/Parameters: true`
- Types in `src/domains/**/types.ts` — domain-owned
- Zod schemas in `src/app/api/**/schemas.ts` — endpoint-owned
- Infer types from Zod: `type T = z.infer<typeof schema>`

### 3.2 React / Next.js

- **Server Components by default** — fetch data in templates, pass to organisms
- **Client Components** only when needed (`"use client"`) — interactive UI, hooks, browser APIs
- **No `useEffect` for data fetching** — Server Components handle it
- **Forms:** Native `<form action>` + React 19 Actions (Phase 2)
- **Dynamic routes:** `src/app/[entity]/[id]/page.tsx`

### 3.3 MUI

- **Never use MUI components directly in features** — wrap in atoms
- **Theme tokens only** — no hardcoded colors, spacing, typography
- **CSS variables** — `cssVariables: true` in theme
- **Component overrides** in `src/theme/overrides.ts` — not `sx` prop abuse
- **Atomic Design mapping:** Atoms wrap MUI; Molecules compose Atoms

### 3.4 Backend / Domain

- **Services are pure** — no HTTP, no DB, no framework code
- **Repositories are interfaces** — implementations in `src/infrastructure/`
- **Domains don't import each other** — cross-domain via application services
- **Validation at boundaries** — Zod in API routes, not in services

### 3.5 File Organization

```
src/
  app/                    # Next.js App Router (pages, layouts, API routes)
    api/                  # API routes only
    (routes)/             # Page routes
  components/             # Atomic Design
    atoms/                # MUI wrappers, primitives
    molecules/            # Composed atoms
    organisms/            # Feature sections
    templates/            # Page layouts (Server Components)
    features/             # Page-specific glue
  domains/                # Business logic (pure)
    council/
    divisions/
    agents/
    memory/
    tasks/
    governance/
    analytics/
  infrastructure/         # Repository implementations (Phase 2+)
  lib/                    # Shared utilities (env, validation, etc.)
  theme/                  # MUI theme, overrides, CSS variables
  types/                  # Shared types (minimal; domain types in domains/)
```

---

## 4. Testing Requirements

| Layer         | Tool       | Location             | Coverage Target                                         |
| ------------- | ---------- | -------------------- | ------------------------------------------------------- |
| Unit          | Vitest     | `tests/unit/`        | Domain services, utilities, validation ≥90%             |
| Integration   | Vitest     | `tests/integration/` | API routes → services → repo (in-memory) ≥80%           |
| E2E           | Playwright | `tests/e2e/`         | Critical flows: Council, tasks, governance ≥5 scenarios |
| Accessibility | axe-core   | Playwright tests     | WCAG 2.1 AA on all pages                                |
| Visual        | Playwright | `tests/e2e/visual/`  | Council Chamber, Division Office (Phase 2)              |

**Run locally before any completion claim:**

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

---

## 5. Security Requirements

- **No secrets in code** — all config via env vars validated by Zod (`src/lib/env.ts`)
- **No external API calls** except Anthropic via `claude` CLI
- **Audit log immutability** — append-only; governance service only writer
- **Division isolation** — service-layer checks; specialists cannot cross divisions
- **Rate limiting** — per-agent, per-division, global (Phase 2)
- **Input validation** — Zod at every API boundary

---

## 6. Prohibited Implementation Patterns

| Pattern                             | Why                          | Alternative                            |
| ----------------------------------- | ---------------------------- | -------------------------------------- |
| `any` type                          | Defeats TypeScript           | Proper types, `unknown` with narrowing |
| `@ts-ignore` / `@ts-expect-error`   | Hides real issues            | Fix the type                           |
| Direct MUI in features              | Inconsistent theming         | Atoms/molecules                        |
| `useEffect` for data fetching       | Race conditions, no SSR      | Server Components                      |
| Global client state (Context/Redux) | Hydration issues, complexity | URL state + local state                |
| Cross-domain imports                | Tight coupling               | Application services                   |
| Direct DB in services               | Untestable, framework-locked | Repository interfaces                  |
| MCP / Hermes references             | Not in architecture          | `claude` subprocess only               |
| Hardcoded colors/spacing            | Breaks theming               | Theme tokens                           |
| Empty placeholder files             | Noise, false completeness    | Create when needed                     |

---

## 7. Rules for Using Subagents

- **Use subagents for independent tasks** — no shared state, no sequential dependency
- **Delegate file searches** — `Explore` agent for broad searches
- **Delegate research** — `Research` agent for external lookups
- **Do NOT delegate:** Architecture decisions, PRD/DESIGN changes, security reviews
- **Each subagent gets one focused prompt** — clear scope, files affected, acceptance criteria
- **Review subagent output** — verify before integrating

---

## 8. Rules for Modifying Existing Files

1. **Read the file first** — understand current implementation
2. **Check all callers** — `Grep` for imports/usages before changing signatures
3. **Preserve error handling** — don't strip validation, logging, fallbacks
4. **Run tests after** — `pnpm test` for affected domain
5. **Update documentation** — if contract changes, update PRD/DESIGN/ADR/API

---

## 9. Rules for Documenting Decisions

- **Every architectural decision → ADR** in `docs/architecture/decisions/`
- **Every requirement change → PRD.md** update with version bump
- **Every UI/UX change → DESIGN.md** update with version bump
- **Every API change → docs/architecture/api-contracts.md** update
- **Cross-reference** — link related docs, don't duplicate

---

## 10. Cross-References

- **PRD.md** — Product requirements
- **DESIGN.md** — UI/UX specification
- **docs/architecture/overview.md** — System architecture
- **docs/architecture/data-model.md** — Entities
- **docs/architecture/api-contracts.md** — API contracts
- **docs/vibecoding/coding-standards.md** — Detailed standards
- **docs/implementation/roadmap.md** — Phase plan
- **docs/implementation/current-status.md** — Current state

---

_End of CLAUDE.md. This document is authoritative for Claude Code sessions._
