# Rose — Commands Reference

> **Status:** Authoritative. docs/development/commands.md lists all available commands.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Package.json Scripts

| Script          | Command                         | Description                               |
| --------------- | ------------------------------- | ----------------------------------------- |
| `dev`           | `next dev`                      | Start development server (localhost:3000) |
| `build`         | `next build`                    | Production build                          |
| `start`         | `next start`                    | Start production server                   |
| `lint`          | `next lint`                     | Run ESLint                                |
| `format:check`  | `prettier --check .`            | Check formatting                          |
| `format`        | `prettier --write .`            | Fix formatting                            |
| `typecheck`     | `tsc --noEmit`                  | TypeScript strict check                   |
| `test`          | `vitest run`                    | Unit + integration tests                  |
| `test:unit`     | `vitest run --reporter=verbose` | Unit tests verbose                        |
| `test:e2e`      | `playwright test`               | E2E tests (headless)                      |
| `test:e2e:ui`   | `playwright test --ui`          | E2E tests with UI                         |
| `test:coverage` | `vitest run --coverage`         | Unit tests with coverage                  |

---

## 2. Development Commands

```bash
# Start dev server
pnpm dev

# Start dev on custom port
PORT=3001 pnpm dev

# Run all quality gates (local CI)
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build

# Fix formatting
pnpm format

# Type-check only
pnpm typecheck

# Lint only
pnpm lint
```

---

## 3. Testing Commands

```bash
# All tests (unit + integration)
pnpm test

# Unit tests with verbose output
pnpm test:unit

# E2E tests (headless, CI mode)
pnpm test:e2e

# E2E tests with Playwright UI (interactive)
pnpm test:e2e:ui

# E2E tests for specific project
pnpm test:e2e --project=chromium
pnpm test:e2e --project=mobile-safari

# E2E tests for specific file
pnpm test:e2e tests/e2e/app.spec.ts

# Unit tests with coverage
pnpm test:coverage

# Run tests in watch mode (dev)
pnpm vitest
```

---

## 4. Playwright Commands

```bash
# Install browsers (with system deps)
pnpm exec playwright install --with-deps chromium

# Install all browsers
pnpm exec playwright install --with-deps

# Show installed browsers
pnpm exec playwright install --list

# Open Playwright UI
pnpm exec playwright test --ui

# Generate test code (codegen)
pnpm exec playwright codegen http://localhost:3000

# Show trace viewer
pnpm exec playwright show-trace trace.zip
```

---

## 5. Dependency Commands

```bash
# Install dependencies (frozen lockfile)
pnpm install --frozen-lockfile

# Install without frozen lockfile (updates lockfile)
pnpm install

# Add production dependency
pnpm add <package>

# Add dev dependency
pnpm add -D <package>

# Remove dependency
pnpm remove <package>

# Update dependencies (interactive)
pnpm update --interactive

# Check outdated
pnpm outdated

# Approve build scripts
pnpm approve-builds esbuild
```

---

## 6. Build and Deployment

```bash
# Production build
pnpm build

# Start production server
pnpm start

# Build analysis (if @next/bundle-analyzer configured)
ANALYZE=true pnpm build

# Vercel deploy (if configured)
pnpm exec vercel --prod
```

---

## 7. Git Commands (Reference)

```bash
# Status
git status

# Diff
git diff
git diff --staged

# Log
git log --oneline -10

# Branch
git branch -a
git checkout -b feature/<name>

# Commit (conventional)
git add .
git commit -m "feat: add council chamber organism"

# Push
git push -u origin feature/<name>

# Pull request (via gh CLI)
gh pr create --title "feat: council chamber" --body "..."
```

---

## 8. Documentation Commands

```bash
# Validate internal links (if markdown-link-check installed)
npx markdown-link-check PRD.md DESIGN.md docs/**/*.md

# Spell check (if cspell installed)
npx cspell "**/*.md" --no-progress
```

---

## 9. Troubleshooting Commands

```bash
# Clear Next.js cache
rm -rf .next

# Clear pnpm cache
pnpm store prune

# Clear node_modules and reinstall
rm -rf node_modules pnpm-lock.yaml
pnpm install

# Clear Playwright cache
rm -rf ~/.cache/ms-playwright

# Reset all
rm -rf .next node_modules pnpm-lock.yaml playwright-report test-results coverage
pnpm install
pnpm exec playwright install --with-deps chromium
```

---

## 10. Cross-References

- **package.json** — Script definitions
- **docs/development/environment-setup.md** — Setup guide
- **docs/development/contribution-workflow.md** — PR process
- **docs/vibecoding/definition-of-done.md** — Quality gate commands

---

_End of Commands Reference. This document is authoritative for command usage._
