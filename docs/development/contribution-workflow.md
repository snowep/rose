# Rose — Contribution Workflow

> **Status:** Authoritative. docs/development/contribution-workflow.md for PR process.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Branching Strategy

```
main (protected)
  │
  ├── feature/<short-name>     # New features (1-3 days)
  ├── fix/<short-name>         # Bug fixes (<1 day)
  ├── docs/<short-name>        # Documentation only
  ├── chore/<short-name>       # Maintenance, deps, config
  └── spike/<short-name>       # Research, throwaway
```

**Rules:**

- Branch from `main`
- Short, descriptive names: `feature/council-chamber`, `fix/health-endpoint-validation`
- No direct commits to `main`
- Delete branch after merge

---

## 2. Pull Request Process

### 2.1 Before Opening PR

- [ ] All quality gates pass locally: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build`
- [ ] `docs/implementation/current-status.md` updated
- [ ] Relevant documentation updated (PRD, DESIGN, ADR, API contracts)
- [ ] No `console.log`, `debugger`, commented-out code
- [ ] Conventional commit messages in branch history

### 2.2 PR Template

```markdown
## Summary

[One paragraph: what this PR does, why]

## Related

- PRD: [section]
- DESIGN: [section]
- ADR: [ADR-XXX if applicable]
- Issue: #[number if applicable]

## Changes

- [File] — [What changed]
- [File] — [What changed]

## Testing

- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] E2E tests added/updated
- [ ] Manual verification: [steps]

## Screenshots (if UI)

| Before | After |
| ------ | ----- |
| [img]  | [img] |

## Checklist

- [ ] Quality gates pass locally
- [ ] Documentation updated
- [ ] No breaking changes (or migration noted)
- [ ] Accessibility verified (axe-core)
- [ ] Responsive verified (3 viewports)
```

### 2.3 Review Process

1. **Author self-reviews** using `code-review-checklist.md`
2. **CI runs automatically** — must pass
3. **Reviewer checks:** Architecture, correctness, security, tests, docs
4. **Author addresses feedback** — new commits, not force-push
5. **Approval + CI green** → Merge (squash and merge)

---

## 3. Commit Conventions

**Format:** `<type>(<scope>): <subject>`

| Type       | Use For                              |
| ---------- | ------------------------------------ |
| `feat`     | New feature                          |
| `fix`      | Bug fix                              |
| `docs`     | Documentation only                   |
| `style`    | Formatting, no code change           |
| `refactor` | Code restructure, no behavior change |
| `test`     | Test addition/modification           |
| `chore`    | Maintenance, deps, config            |
| `perf`     | Performance improvement              |

**Examples:**

```
feat(council): add CouncilChamber organism with 11 seats
fix(api): health endpoint returns correct timestamp format
docs(architecture): add ADR-008 for Atomic Design
test(e2e): add Council session flow test
chore(deps): update MUI to 6.3.0
```

---

## 4. Code Review Standards

**Reviewer checks:**

- [ ] Correctness (matches PRD/DESIGN)
- [ ] Architecture (domain boundaries, Atomic Design)
- [ ] Security (no secrets, validation, audit)
- [ ] Performance (no regressions, bundle size)
- [ ] Accessibility (WCAG 2.1 AA)
- [ ] Tests (coverage, quality, E2E flows)
- [ ] Documentation (updated, cross-referenced)

**Review tone:** Constructive, specific, actionable. Ask questions, don't assume.

---

## 5. Merge Strategy

- **Squash and merge** — single commit to main
- **Commit message:** PR title + number
- **Delete branch** after merge
- **No fast-forward** — explicit merge commit

---

## 6. Cross-References

- **docs/development/git-workflow.md** — Branching details
- **docs/development/commands.md** — Git commands
- **docs/vibecoding/definition-of-done.md** — Completion criteria
- **docs/vibecoding/code-review-checklist.md** — Review checklist

---

_End of Contribution Workflow. This document is authoritative for PR process._
