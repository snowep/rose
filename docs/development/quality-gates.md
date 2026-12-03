# Rose — Quality Gates

> **Status:** Authoritative. docs/development/quality-gates.md defines mandatory checks.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Local Quality Gates (Run Before Every Completion Claim)

```bash
# All must pass — no exceptions
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

| Gate               | Command             | Must Pass | Typical Time |
| ------------------ | ------------------- | --------- | ------------ |
| Format             | `pnpm format:check` | ✅        | ~5s          |
| Lint               | `pnpm lint`         | ✅        | ~10s         |
| TypeScript         | `pnpm typecheck`    | ✅        | ~15s         |
| Unit + Integration | `pnpm test`         | ✅        | ~30s         |
| E2E                | `pnpm test:e2e`     | ✅        | ~60s         |
| Build              | `pnpm build`        | ✅        | ~60s         |

---

## 2. CI Quality Gates (GitHub Actions)

Defined in `.github/workflows/ci.yml` (ADR-007). Four parallel jobs:

| Job                    | Steps                                                            | Failure = Block |
| ---------------------- | ---------------------------------------------------------------- | --------------- |
| **lint-and-typecheck** | format:check → lint → typecheck                                  | Yes             |
| **unit-tests**         | pnpm test                                                        | Yes             |
| **e2e-tests**          | playwright install → pnpm test:e2e → upload artifacts on failure | Yes             |
| **build**              | pnpm build                                                       | Yes             |

**All jobs must pass for PR merge.**

---

## 3. Gate Details

### 3.1 Format (Prettier)

- Config: `.prettierrc.json`
- Plugin: `prettier-plugin-organize-imports`
- Runs on all tracked files

### 3.2 Lint (ESLint)

- Config: `.eslintrc.json`
- Extends: `next/core-web-vitals`, `next/typescript`
- Custom rule: No imports from `**/components/**/implementation`

### 3.3 TypeScript (tsc --noEmit)

- Config: `tsconfig.json`
- Strict mode + `noUncheckedIndexedAccess` + `noUnusedLocals/Parameters`
- No `any`, no `@ts-ignore`, no unused code

### 3.4 Unit + Integration Tests (Vitest)

- Config: `vitest.config.ts`
- Environment: Node
- Coverage: `@vitest/coverage-v8` (configured but not enforced in MVP)

### 3.5 E2E Tests (Playwright)

- Config: `playwright.config.ts`
- Browsers: Chromium, Mobile Safari (iPhone 14)
- webServer: `pnpm dev` on localhost:3000
- axe-core injected for accessibility

### 3.6 Build (Next.js)

- Command: `next build`
- Output: `.next/` (production build)
- Verifies: No type errors, no missing modules, valid routes

---

## 4. Gate Enforcement

| Context               | Enforcement                            |
| --------------------- | -------------------------------------- |
| **Local development** | Developer runs before completion claim |
| **Pre-commit**        | Not configured (manual) — CI is gate   |
| **Pull request**      | GitHub Actions required status checks  |
| **Merge to main**     | All CI jobs green required             |
| **Release**           | Not applicable (no releases yet)       |

---

## 5. Bypassing Gates

**Never bypass.** If a gate fails:

1. Fix the root cause
2. Re-run the specific gate
3. Re-run full suite
4. Only then claim completion

**No:** `--no-verify`, skipping tests, ignoring lint errors, `ts-ignore`.

---

## 6. Cross-References

- **docs/vibecoding/definition-of-done.md** — Completion criteria
- **docs/vibecoding/testing-guide.md** — Test requirements
- **ADR-006** — Testing strategy
- **ADR-007** — CI/CD decisions
- **.github/workflows/ci.yml** — CI implementation

---

_End of Quality Gates. This document is authoritative for verification._
