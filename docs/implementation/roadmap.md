# Rose — Implementation Roadmap

> **Status:** Authoritative. docs/implementation/roadmap.md defines phase sequencing.
> **Last updated:** 2026-12-07
> **Version:** 0.1.0

---

## 1. Phase Overview

| Phase | Name                   | Focus                                                  | Duration  | Status         |
| ----- | ---------------------- | ------------------------------------------------------ | --------- | -------------- |
| **0** | Foundation             | App shell, health, CI, docs                            | 1-2 days  | ✅ Complete    |
| **1** | Council & Divisions    | Council Chamber, Division Offices, Agent Registry      | 1-2 weeks | 🔄 In Progress |
| **2** | Memory & Tasks         | Persistent memory, task delegation, SQLite/Drizzle     | 1-2 weeks | ⏳ Planned     |
| **3** | Governance & Analytics | Approval workflows, audit log, dashboards              | 1-2 weeks | ⏳ Planned     |
| **4** | Polish & Harden        | Accessibility, responsive, performance, security audit | 1 week    | ⏳ Planned     |

---

## 2. Phase 0: Foundation (Complete)

### Deliverables

- [x] Next.js 15 + React 19 + TypeScript strict + MUI 9
- [x] Atomic Design structure (`src/components/atoms|molecules|organisms|templates|features`)
- [x] Theme with CSS variables, dark mode, division color tokens
- [x] GET `/api/health` with Zod env validation
- [x] Vitest (unit/integration) + Playwright (E2E) + axe-core
- [x] GitHub Actions CI (lint, typecheck, test, e2e, build)
- [x] Documentation foundation (PRD, DESIGN, architecture, vibecoding, development)

### Verification

- `pnpm dev` → http://localhost:3000 shows "Rose" identity
- `curl /api/health` → 200 + valid JSON
- All quality gates pass

---

## 3. Phase 1: Council & Divisions

### 3.1 Council Chamber (Priority: Critical)

| Task                                              | Files                                           | Tests       |
| ------------------------------------------------- | ----------------------------------------------- | ----------- |
| CouncilMember types + repository                  | `src/domains/council/types.ts`, `repository.ts` | Unit        |
| CouncilService (sessions, voting, decisions)      | `src/domains/council/service.ts`                | Unit        |
| Council API routes (sessions, members, decisions) | `src/app/api/council/**`                        | Integration |
| CouncilSeat atom (5 states)                       | `src/components/atoms/CouncilSeat/`             | Unit        |
| CouncilChamber organism (11-seat ellipse)         | `src/components/organisms/CouncilChamber/`      | Unit + E2E  |
| Council page (template + page)                    | `src/app/council/`                              | E2E         |
| Real-time presence (Phase 2 SSE)                  | —                                               | —           |

### 3.2 Division Offices (Priority: Critical)

| Task                                         | Files                                      | Tests       |
| -------------------------------------------- | ------------------------------------------ | ----------- |
| Division + Specialist types                  | `src/domains/divisions/types.ts`           | Unit        |
| DivisionService (roster, capacity, policies) | `src/domains/divisions/service.ts`         | Unit        |
| Division API routes                          | `src/app/api/divisions/**`                 | Integration |
| AgentCard molecule                           | `src/components/molecules/AgentCard/`      | Unit        |
| DivisionOffice organism                      | `src/components/organisms/DivisionOffice/` | Unit + E2E  |
| Divisions page + detail pages                | `src/app/divisions/`                       | E2E         |

### 3.3 Agent Registry (Priority: High)

| Task                             | Files                                       | Tests       |
| -------------------------------- | ------------------------------------------- | ----------- |
| AgentProfile types + registry    | `src/domains/agents/types.ts`, `service.ts` | Unit        |
| Agent invocation API             | `src/app/api/agents/[id]/invoke/route.ts`   | Integration |
| AgentCard reuse in registry view | `src/components/features/agents/`           | E2E         |

### Phase 1 Exit Criteria

- Council Chamber renders 11 seats with states (4 founders at seats 1-4, 7 vacant at-large seats); no Chair; quorum = 6
- Division Offices show 6 divisions with specialist rosters
- Agent registry lists 45+ specialists
- All Phase 1 quality gates pass

---

## 4. Phase 2: Memory & Tasks

### 4.1 Persistent Memory (Priority: Critical)

| Task                                            | Files                                         | Tests       |
| ----------------------------------------------- | --------------------------------------------- | ----------- |
| SQLite + Drizzle setup                          | `src/infrastructure/db/`, `drizzle.config.ts` | —           |
| Migration: filesystem → SQLite                  | `scripts/migrate-phase1.ts`                   | Integration |
| Memory domain (decisions, knowledge, artifacts) | `src/domains/memory/`                         | Unit        |
| Memory API + search                             | `src/app/api/memory/**`                       | Integration |
| Memory graph view (cytoscape/d3)                | `src/components/organisms/MemoryGraph/`       | Unit + E2E  |
| Memory list view                                | `src/components/organisms/MemoryList/`        | Unit + E2E  |

### 4.2 Task Delegation (Priority: Critical)

| Task                                          | Files                                       | Tests       |
| --------------------------------------------- | ------------------------------------------- | ----------- |
| Task domain (full lifecycle)                  | `src/domains/tasks/`                        | Unit        |
| Task API (CRUD + assign + delegate + approve) | `src/app/api/tasks/**`                      | Integration |
| TaskBoard organism (kanban)                   | `src/components/organisms/TaskBoard/`       | Unit + E2E  |
| Delegation UI (modal, scope, deadline)        | `src/components/molecules/DelegationModal/` | Unit        |
| Task pages (board, list, detail)              | `src/app/tasks/`                            | E2E         |

### 4.3 Agent Invocation Engine (Priority: High)

| Task                                       | Files                          | Tests            |
| ------------------------------------------ | ------------------------------ | ---------------- |
| Existing Claude Code runtime adapter       | `src/domains/council/runtime/` | Automated + Live |
| Working directory isolation and validation | `src/domains/council/runtime/` | Unit             |
| Artifact collection + storage              | `src/domains/tasks/`           | Unit             |
| Rate limiting + queue                      | `src/domains/tasks/`           | Unit             |

> Claude Code subprocess execution has an existing implementation in the
> Council runtime adapter. Its existence does not establish successful
> real-world execution. Live authenticated CLI verification remains a
> V1 acceptance requirement.

### Phase 2 Exit Criteria

- SQLite operational; Phase 1 data migrated
- Memory graph + list views functional with search
- Task kanban board: create → assign → delegate → complete
- Agent invocation works end-to-end (Claude Code subprocess)
- All Phase 2 quality gates pass

---

## 5. Phase 3: Governance & Analytics

### 5.1 Governance Workflows (Priority: High)

| Task                                 | Files                                       | Tests      |
| ------------------------------------ | ------------------------------------------- | ---------- |
| Policy engine (CEL/structured rules) | `src/domains/governance/`                   | Unit       |
| Approval queue UI                    | `src/components/organisms/GovernanceQueue/` | Unit + E2E |
| Audit log (append-only)              | `src/domains/governance/audit.ts`           | Unit       |
| Escalation timers                    | `src/lib/escalation.ts`                     | Unit       |

### 5.2 Analytics Dashboards (Priority: High)

| Task                                               | Files                                          | Tests |
| -------------------------------------------------- | ---------------------------------------------- | ----- |
| Analytics domain (metrics computation)             | `src/domains/analytics/`                       | Unit  |
| KPI cards + charts (Recharts)                      | `src/components/organisms/AnalyticsDashboard/` | Unit  |
| Council health, division velocity, specialist load | `src/app/analytics/`                           | E2E   |
| Export (CSV, PNG)                                  | —                                              | —     |

### Phase 3 Exit Criteria

- Governance approval queue: request → approve/reject → audit
- Analytics dashboards render real metrics
- Audit log immutable and queryable
- All Phase 3 quality gates pass

---

## 6. Phase 4: Polish & Harden

| Area              | Tasks                                                               |
| ----------------- | ------------------------------------------------------------------- |
| **Accessibility** | Full WCAG 2.1 AA audit; NVDA/VoiceOver testing; fix all violations  |
| **Responsive**    | Mobile/tablet/desktop verified on all pages; touch targets ≥44px    |
| **Performance**   | Lighthouse CI; bundle analysis; lazy load heavy organisms; CLS <0.1 |
| **Security**      | Dependency audit; secret scan; rate limit verification; CSP headers |
| **Documentation** | Final review; cross-reference check; onboarding validation          |

### Phase 4 Exit Criteria

- Lighthouse: Performance ≥90, Accessibility 100, Best Practices ≥90
- Zero accessibility violations (axe-core + manual)
- Zero critical/high security findings
- All documentation accurate and cross-referenced

---

## 7. Milestone Summary

| Milestone                      | Target | Criteria                               |
| ------------------------------ | ------ | -------------------------------------- |
| **M0: Foundation**             | Day 2  | ✅ Health endpoint, CI, docs           |
| **M1: Council + Divisions UI** | Week 2 | 11 seats, 6 offices, 45 agents         |
| **M2: Memory + Tasks + DB**    | Week 4 | SQLite, kanban, delegation, invocation |
| **M3: Governance + Analytics** | Week 6 | Approvals, audit, dashboards           |
| **M4: Production Ready**       | Week 7 | A11y, perf, security, docs             |

---

## 8. Cross-References

- **PRD.md** §15 (MVP scope)
- **docs/implementation/current-status.md** (Live status)
- **docs/implementation/blockers.md** (Active blockers)
- **docs/vibecoding/phase-execution-template.md** (Per-phase planning)

---

_End of Roadmap. This document is authoritative for phase sequencing._
