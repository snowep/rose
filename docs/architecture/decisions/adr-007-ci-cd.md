# ADR-007: CI/CD — GitHub Actions with pnpm, Node 24

## Status

Accepted

## Context

Rose needs automated verification on every push/PR:

- Format, lint, typecheck
- Unit/integration tests
- E2E tests with Playwright
- Production build
- Artifact upload on failure

## Decision

**GitHub Actions** workflow (`.github/workflows/ci.yml`) with:

- Ubuntu-latest runners
- Node.js 24 (LTS current)
- pnpm 12 via `pnpm/action-setup`
- Dependency caching via `actions/setup-node` cache
- Four parallel jobs: lint-and-typecheck, unit-tests, e2e-tests, build
- Playwright artifacts uploaded on failure

## Alternatives Considered

| Option                  | Verdict                                |
| ----------------------- | -------------------------------------- |
| GitLab CI               | Not using GitLab                       |
| CircleCI                | GitHub Actions native; no extra config |
| Local-only verification | Insufficient for team/CI gate          |

## Consequences

### Positive

- Native GitHub integration; status checks on PRs
- Caching speeds up subsequent runs
- Parallel jobs reduce total CI time

### Negative

- Requires GitHub repository (snowep/rose exists)
- No private credentials in initial workflow (by design)

### Neutral

- Self-hosted runners possible later for cost/control

## Related

- ADR-006 (Testing strategy executed in CI)
- package.json scripts (lint, typecheck, test, test:e2e, build)
- PRD.md §17 (CI acceptance criteria)
