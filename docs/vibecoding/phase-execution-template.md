# Rose — Phase Execution Template

> **Status:** Authoritative. docs/vibecoding/phase-execution-template.md for task planning.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## Template

Copy this template for each task/phase. Fill out **before coding**, complete **after coding**.

````markdown
# Phase Execution: [Task Name]

## Phase Objective

[One sentence: what this phase delivers]

## Scope

### In Scope

- [Deliverable 1]
- [Deliverable 2]

### Out of Scope

- [Explicitly deferred]
- [Not doing]

## Dependencies

- [Prerequisite task/phase]
- [External dependency]
- [ADR decision needed]

## Task Sequence

| #   | Task   | Files Affected | Agent  | Est. Time | Depends On |
| --- | ------ | -------------- | ------ | --------- | ---------- |
| 1   | [Task] | [paths]        | [type] | [N]       | —          |
| 2   | [Task] | [paths]        | [type] | [N]       | 1          |
| 3   | [Task] | [paths]        | [type] | [N]       | 1,2        |

## Implementation Prompts

### Task 1: [Name]

```prompt
[Full prompt per prompting-guide.md structure]
```
````

### Task 2: [Name]

```prompt
[Full prompt per prompting-guide.md structure]
```

## Testing Plan

| Layer       | Tests         | Location              |
| ----------- | ------------- | --------------------- |
| Unit        | [N tests]     | tests/unit/...        |
| Integration | [N tests]     | tests/integration/... |
| E2E         | [N scenarios] | tests/e2e/...         |

## Risks and Blockers

| Risk   | Likelihood   | Impact       | Mitigation |
| ------ | ------------ | ------------ | ---------- |
| [Risk] | High/Med/Low | High/Med/Low | [Action]   |

## Exit Criteria

- [ ] All quality gates pass (format, lint, typecheck, test, test:e2e, build)
- [ ] Documentation updated (current-status.md, PRD, DESIGN, ADR, API)
- [ ] No console errors in E2E
- [ ] axe-core 0 violations
- [ ] Completion report written

## Completion Report

### Files Created/Modified

| Path | Action | Lines |
| ---- | ------ | ----- |

### Tests Added

- [test file] — N tests

### Quality Gates

- Format: ✅ PASS / ❌ FAIL
- Lint: ✅ PASS / ❌ FAIL
- Typecheck: ✅ PASS / ❌ FAIL
- Unit tests: ✅ PASS / ❌ FAIL (N tests)
- E2E tests: ✅ PASS / ❌ FAIL (N tests)
- Build: ✅ PASS / ❌ FAIL

### Documentation Updated

- [ ] current-status.md
- [ ] PRD.md
- [ ] DESIGN.md
- [ ] ADR
- [ ] API contracts

### Known Limitations

- [Limitations per definition-of-done.md §5]

### Next Steps

- [Per roadmap]

````

---

## Usage Instructions

1. **Before starting:** Copy template → fill Objective, Scope, Dependencies, Task Sequence, Prompts, Testing Plan, Risks
2. **During execution:** Update task status, note blockers in Risks section
3. **After completion:** Fill Exit Criteria, Completion Report, Known Limitations, Next Steps
4. **Archive:** Save completed template in `docs/implementation/executed-phases/[date]-[task-name].md`

---

## Example: Phase 1 Foundation (Completed)

```markdown
# Phase Execution: Foundation — App Shell, Health Endpoint, CI, Docs

## Phase Objective
Establish Next.js 15 + MUI 9 application shell with health endpoint, test infrastructure, CI pipeline, and complete documentation foundation.

## Scope
### In Scope
- Package.json with pinned dependencies
- Next.js App Router + TypeScript strict + MUI 9 theme
- GET /api/health endpoint with Zod env validation
- Vitest + Playwright + axe-core configuration
- GitHub Actions CI workflow
- PRD.md, DESIGN.md, architecture docs, vibecoding docs

### Out of Scope
- Council Chamber UI
- Division Office UI
- Agent registry
- Database (Phase 2)
- Authentication

## Dependencies
- Node.js 22+, pnpm 12+
- GitHub repository (snowep/rose)
- No external services

## Task Sequence
| # | Task | Files Affected | Agent | Est. Time | Depends On |
|---|------|----------------|-------|-----------|------------|
| 1 | Repo audit, toolchain check | — | Parent | 15m | — |
| 2 | package.json, tsconfig, next.config, eslint, prettier | Root configs | Parent | 30m | 1 |
| 3 | Env validation (Zod), health endpoint | src/lib/env.ts, src/app/api/health/route.ts | Parent | 30m | 2 |
| 4 | MUI theme, ThemeRegistry, layout, page | src/theme/*, src/app/layout.tsx, src/app/page.tsx | Parent | 45m | 2 |
| 5 | Atomic Design atoms (Logo), organisms (AppShell) | src/components/atoms/Logo, src/components/organisms/AppShell | Parent | 30m | 4 |
| 6 | Vitest config, unit tests (env, app-config) | vitest.config.ts, tests/unit/*.test.ts | Parent | 30m | 2 |
| 7 | Playwright config, E2E tests (app, health) | playwright.config.ts, tests/e2e/*.spec.ts | Parent | 30m | 2 |
| 8 | GitHub Actions CI workflow | .github/workflows/ci.yml | Parent | 20m | 2 |
| 9 | Documentation foundation (13 files) | PRD.md, DESIGN.md, docs/architecture/*, docs/vibecoding/* | Parent | 120m | 1 |

## Risks and Blockers
| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| MUI v9 + Next 15 + React 19 compatibility | Medium | High | Verified via ADR-001, ADR-002; test build early |
| pnpm install esbuild script approval | High | Medium | Pre-approve in setup |
| Playwright browser install in CI | Low | Medium | Use --with-deps flag |
| Documentation volume | High | Low | Template-driven; cross-reference not duplicate |

## Exit Criteria
- [x] All quality gates pass
- [x] Documentation complete and cross-referenced
- [x] No console errors
- [x] axe-core passes (placeholder page)

## Completion Report
[Filled after execution]
````

---

## Cross-References

- **docs/vibecoding/prompting-guide.md** — Prompt structure for Implementation Prompts
- **docs/vibecoding/testing-guide.md** — Test plan requirements
- **docs/vibecoding/definition-of-done.md** — Exit criteria source
- **docs/vibecoding/bug-and-blocker-management.md** — Blocker tracking
- **docs/implementation/roadmap.md** — Phase sequencing

---

_End of Phase Execution Template. Use for every task/phase._
