# Rose — Test Strategy

> **Status:** Authoritative. docs/testing/test-strategy.md defines overall testing approach.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Strategy Overview

```
Testing Layers (Bottom-Up)
┌─────────────────────────────────────────────────────────────┐
│                    E2E (Playwright)                         │  ← 10-20 critical flows
│  Real browser, real server, real user journeys              │
├─────────────────────────────────────────────────────────────┤
│               Integration (Vitest)                          │  ← API routes → services → repo
│  Test boundaries: HTTP in → service → repository (mock)     │
├─────────────────────────────────────────────────────────────┤
│                 Unit (Vitest)                               │  ← Domain logic, components
│  Pure functions, React components (atoms/molecules)         │
└─────────────────────────────────────────────────────────────┘
```

**Distribution target:** 70% Unit / 20% Integration / 10% E2E

---

## 2. Layer Details

### 2.1 Unit Tests (Vitest)

| Target              | Location                 | Coverage Goal                   |
| ------------------- | ------------------------ | ------------------------------- |
| Domain services     | `tests/unit/<domain>/`   | ≥90% branches                   |
| Validation schemas  | `tests/unit/validation/` | 100%                            |
| Utility functions   | `tests/unit/lib/`        | ≥80%                            |
| Atoms/Molecules     | `tests/unit/components/` | ≥80% (render, props, callbacks) |
| Type guards/mappers | `tests/unit/types/`      | 100%                            |

**Run:** `pnpm test:unit`

### 2.2 Integration Tests (Vitest)

| Target                     | Location                          | Coverage Goal           |
| -------------------------- | --------------------------------- | ----------------------- |
| API routes (all methods)   | `tests/integration/<resource>/`   | Happy + 400/404/409/500 |
| Repository implementations | `tests/integration/repositories/` | CRUD + query variants   |
| Cross-domain services      | `tests/integration/cross-domain/` | Key interactions        |

**Run:** `pnpm test` (includes unit)

### 2.3 E2E Tests (Playwright)

| Target               | Location                                | Scenarios                             |
| -------------------- | --------------------------------------- | ------------------------------------- |
| Council session flow | `tests/e2e/council-session.spec.ts`     | Convene → vote → decide               |
| Task delegation flow | `tests/e2e/task-delegation.spec.ts`     | Create → assign → delegate → complete |
| Governance approval  | `tests/e2e/governance-approval.spec.ts` | Request → approve/reject → audit      |
| Memory search        | `tests/e2e/memory-search.spec.ts`       | Graph → list → detail                 |
| Responsive           | `tests/e2e/responsive.spec.ts`          | 3 viewports × core pages              |
| Accessibility        | Integrated in all E2E                   | axe-core 0 violations                 |
| Console errors       | Integrated in all E2E                   | 0 errors                              |

**Run:** `pnpm test:e2e`

---

## 3. Test Data Management

### 3.1 Fixtures

```
tests/fixtures/
  task-repository.ts      # In-memory TaskRepository
  council-repository.ts   # In-memory CouncilRepository
  agent-registry.ts       # Mock AgentProfile[]
  division-data.ts        # Mock Division[]
  builders/
    task-builder.ts       # createTask(overrides)
    agent-builder.ts      # createAgent(overrides)
```

### 3.2 Principles

- **No shared mutable state** between tests
- **Builders** for entity creation (not raw objects)
- **In-memory repositories** for integration tests (Phase 1)
- **Database fixtures** for Phase 2+ (Drizzle seed)

---

## 4. Accessibility Testing

**Every E2E test includes:**

```typescript
import AxeBuilder from "@axe-core/playwright";

const results = await new AxeBuilder({ page })
  .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
  .analyze();
expect(results.violations).toHaveLength(0);
```

**Manual verification (pre-release):**

- NVDA (Windows) + Chrome
- VoiceOver (macOS) + Safari
- Keyboard-only navigation
- High contrast mode

---

## 5. Responsive Testing

**Viewports tested:**

| Name    | Width | Height | Device    |
| ------- | ----- | ------ | --------- |
| Mobile  | 375   | 667    | iPhone SE |
| Tablet  | 768   | 1024   | iPad      |
| Desktop | 1280  | 720    | Laptop    |

**Every E2E test runs at all 3 viewports** (parameterized).

---

## 6. Visual Regression (Phase 2+)

- **Tool:** Playwright screenshot comparison
- **Targets:** CouncilChamber, DivisionOffice, TaskBoard, AnalyticsDashboard
- **Baseline:** Committed in `tests/e2e/visual/baselines/`
- **Threshold:** 0.2% pixel difference

---

## 7. Performance Testing (Phase 4)

- **Lighthouse CI** in GitHub Actions
- **Budgets:** LCP <2.5s, INP <200ms, CLS <0.1
- **Bundle analysis:** `@next/bundle-analyzer` on build

---

## 8. CI Integration

```yaml
# .github/workflows/ci.yml
jobs:
  unit-tests:
    steps: [checkout, setup-node, pnpm-install, pnpm test]
  e2e-tests:
    steps: [checkout, setup-node, pnpm-install, playwright-install, pnpm test:e2e]
    # Upload artifacts on failure
```

**All layers must pass** for PR merge.

---

## 9. Test Commands

| Command              | Layers             | Use Case      |
| -------------------- | ------------------ | ------------- |
| `pnpm test`          | Unit + Integration | Dev loop, CI  |
| `pnpm test:unit`     | Unit only          | Fast feedback |
| `pnpm test:e2e`      | E2E                | Pre-merge, CI |
| `pnpm test:e2e:ui`   | E2E + UI           | Debugging     |
| `pnpm test:coverage` | Unit + Coverage    | Reporting     |

---

## 10. Cross-References

- **docs/vibecoding/testing-guide.md** — Implementation patterns
- **docs/vibecoding/definition-of-done.md** — Completion criteria
- **ADR-006** — Testing strategy decisions
- **ADR-007** — CI/CD decisions

---

_End of Test Strategy. This document is authoritative for testing approach._
