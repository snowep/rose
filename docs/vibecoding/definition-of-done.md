# Rose — Definition of Done

> **Status:** Authoritative. docs/vibecoding/definition-of-done.md defines completion criteria.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Required Implementation Evidence

For every task/feature, the following must exist and be verified:

| Evidence              | Verification                                                            |
| --------------------- | ----------------------------------------------------------------------- |
| **Source code**       | Files created/modified per plan; compile without errors                 |
| **TypeScript**        | `pnpm typecheck` passes (strict mode, no `any`, no unused)              |
| **Linting**           | `pnpm lint` passes (ESLint + Next.js rules)                             |
| **Formatting**        | `pnpm format:check` passes (Prettier)                                   |
| **Unit tests**        | `pnpm test` passes; new code covered ≥90% (services), ≥80% (components) |
| **Integration tests** | `pnpm test` passes; API routes tested (success + error)                 |
| **E2E tests**         | `pnpm test:e2e` passes; critical flows covered                          |
| **Accessibility**     | axe-core 0 violations in E2E; manual screen reader spot-check           |
| **Build**             | `pnpm build` succeeds (production Next.js build)                        |
| **No console errors** | E2E tests capture 0 browser console errors                              |

---

## 2. Required Tests

| Layer                    | Minimum                             | Location                        |
| ------------------------ | ----------------------------------- | ------------------------------- |
| Unit — Domain services   | 100% public functions               | `tests/unit/<domain>/`          |
| Unit — Atoms/Molecules   | Render, props, callbacks            | `tests/unit/components/`        |
| Integration — API routes | Happy path + 400/404/409/500        | `tests/integration/<resource>/` |
| E2E — Critical flows     | 1 per user journey                  | `tests/e2e/*.spec.ts`           |
| Accessibility            | All pages in flow                   | Integrated in E2E               |
| Responsive               | 3 viewports (mobile/tablet/desktop) | `tests/e2e/responsive.spec.ts`  |

---

## 3. CI Status

All GitHub Actions checks must pass:

- [ ] Lint & Typecheck job
- [ ] Unit & Integration Tests job
- [ ] Playwright E2E Tests job
- [ ] Production Build job

**No exceptions.** Failed checks block completion.

---

## 4. Documentation Updates

Every completion must update:

| Document                                 | When to Update                                          |
| ---------------------------------------- | ------------------------------------------------------- |
| `docs/implementation/current-status.md`  | Always — mark feature done, note any debt               |
| `PRD.md`                                 | If requirements changed or clarified                    |
| `DESIGN.md`                              | If UI/UX deviated from spec or new patterns established |
| `docs/architecture/decisions/ADR-XXX.md` | If architectural decision made                          |
| `docs/architecture/api-contracts.md`     | If endpoints added/changed                              |
| `docs/architecture/data-model.md`        | If entities changed                                     |
| `docs/implementation/blockers.md`        | If new blockers discovered                              |

**Cross-reference:** Link related docs; don't duplicate content.

---

## 5. Known Limitations (Must Be Documented)

At completion, explicitly list:

```markdown
## Known Limitations

- [Shortcut]: [Description of limit] — [When to upgrade]
  Example: "shortcut: In-memory repo loses data on restart — Phase 2 SQLite"
- [Deferred]: [Feature deferred per PRD/roadmap] — [Phase]
- [Technical debt]: [Code that needs refactor] — [Ticket/ADR reference]
```

**No silent debt.** Every compromise documented.

---

## 6. Acceptance Criteria (from PRD.md §17)

| Criterion                              | Verification                                       |
| -------------------------------------- | -------------------------------------------------- |
| AC-1: Dev server + health endpoint     | `pnpm dev` → `curl /api/health` → 200 + valid JSON |
| AC-2: All tests pass in CI             | GitHub Actions green                               |
| AC-3: TypeScript/ESLint/Prettier clean | `pnpm typecheck && pnpm lint && pnpm format:check` |
| AC-4: Production build succeeds        | `pnpm build` → `.next/` generated                  |
| AC-5: Council Chamber renders          | E2E test + manual verification                     |
| AC-6: Agent registry lists 45+         | E2E test + manual verification                     |
| AC-7: Memory view functional           | E2E test + manual verification                     |
| AC-8: Task delegation flow             | E2E test (create → assign → track → complete)      |
| AC-9: Governance approval queue        | E2E test (request → approve/reject)                |
| AC-10: Responsive + WCAG 2.1 AA        | axe-core + viewport tests                          |

---

## 7. Completion Report

**Required output format** (from `prompting-guide.md`):

```markdown
## Completion Report: [Task Name]

### Files Created/Modified

| Path | Action | Lines |
| ---- | ------ | ----- |

### Tests Added

- [test file] — N tests

### Quality Gates

- Format: ✅ PASS
- Lint: ✅ PASS
- Typecheck: ✅ PASS
- Unit tests: ✅ PASS (N tests)
- E2E tests: ✅ PASS (N tests)
- Build: ✅ PASS

### Documentation Updated

- [ ] PRD.md — [section]
- [ ] DESIGN.md — [section]
- [ ] ADR — [ADR-XXX]
- [ ] API contracts — [endpoint]
- [ ] current-status.md — [updated]

### Known Limitations

- [Limitations per §5]

### Next Steps

- [Per roadmap]
```

---

## 8. Cross-References

- **docs/vibecoding/CLAUDE.md** — Project instructions
- **docs/vibecoding/coding-standards.md** — Implementation standards
- **docs/vibecoding/testing-guide.md** — Test requirements
- **docs/vibecoding/code-review-checklist.md** — Pre-completion review
- **PRD.md** §17 — Acceptance criteria
- **docs/implementation/roadmap.md** — Phase sequencing

---

_End of Definition of Done. This document is authoritative for task completion._
