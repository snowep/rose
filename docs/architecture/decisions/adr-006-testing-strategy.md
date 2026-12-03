# ADR-006: Testing Strategy — Vitest + Playwright + axe-core

## Status

Accepted

## Context

Rose requires:

- Unit tests for domain logic, validation, utilities
- Integration tests for API routes → services → repositories
- E2E tests for critical user flows (Council, tasks, governance)
- Accessibility compliance (WCAG 2.1 AA)
- CI integration with artifact upload on failure

## Decision

| Layer              | Tool       | Config                                                       |
| ------------------ | ---------- | ------------------------------------------------------------ |
| Unit / Integration | Vitest     | `vitest.config.ts` — Node environment, path aliases          |
| E2E                | Playwright | `playwright.config.ts` — Chromium + Mobile Safari, webServer |
| Accessibility      | axe-core   | Integrated in Playwright tests                               |

## Alternatives Considered

| Option                  | Verdict                                                |
| ----------------------- | ------------------------------------------------------ |
| Jest                    | Legacy; Vitest is faster, native ESM, same API         |
| Cypress                 | Heavier; Playwright has better multi-browser, parallel |
| Testing Library (React) | Used within Vitest for component tests                 |
| Storybook               | Not needed; no component library publishing            |

## Consequences

### Positive

- Vitest + Playwright share config patterns; single test command
- axe-core in Playwright catches a11y regressions in CI
- webServer manages dev server lifecycle for E2E

### Negative

- Two test runners to maintain (mitigated: clear separation of concerns)

### Neutral

- Coverage via `@vitest/coverage-v8`

## Related

- ADR-007 (CI runs all test layers)
- docs/testing/test-strategy.md (Detailed strategy)
- PRD.md §17 (Acceptance criteria)
