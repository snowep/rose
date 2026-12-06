# Rose — Git Workflow

> **Status:** Authoritative. docs/development/git-workflow.md for branching and history.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Branch Structure

```
main (protected, deployable)
  │
  ├── feature/*     # New features
  ├── fix/*         # Bug fixes
  ├── docs/*        # Documentation only
  ├── chore/*       # Maintenance
  └── spike/*       # Research (throwaway)
```

**Naming:** `type/short-kebab-description`

- `feature/council-chamber-organism`
- `fix/health-endpoint-validation`
- `docs/architecture-overview`
- `chore/update-mui-63`

---

## 2. Branch Lifecycle

```
1. git checkout main && git pull
2. git checkout -b feature/<name>
3. Work... (commit frequently, conventional messages)
4. Push: git push -u origin feature/<name>
5. Open PR: gh pr create
6. CI runs → Review → Address feedback
7. Merge: Squash and merge
8. Delete branch: git branch -d feature/<name> && git push origin --delete feature/<name>
9. git checkout main && git pull
```

---

## 3. Commit Conventions

**Format:** `<type>(<scope>): <subject>`

| Type       | Description                     |
| ---------- | ------------------------------- |
| `feat`     | New feature                     |
| `fix`      | Bug fix                         |
| `docs`     | Documentation                   |
| `style`    | Formatting only                 |
| `refactor` | Restructure, no behavior change |
| `test`     | Tests                           |
| `chore`    | Maintenance                     |
| `perf`     | Performance                     |

**Scope:** Domain or component: `council`, `divisions`, `agents`, `tasks`, `governance`, `analytics`, `ui`, `api`, `theme`, `config`, `ci`, `docs`

**Subject:** Imperative, lowercase, no period: "add CouncilChamber organism", not "Adds CouncilChamber organism"

---

## 4. Commit Message Template

```
<type>(<scope>): <subject>

<body - optional, explains why and what changed>

<footer - optional, references>
```

**Example:**

```
feat(council): add CouncilChamber organism with 11-seat ellipse

Implements DESIGN.md §9.1. Renders 11 seats with 5 states (idle, speaking,
voting-yes, voting-no, absent). Founder approval tools: nomination, evaluation, 3-of-4 vote tracking.

Refs: PRD.md §8, DESIGN.md §9.1, ADR-008
```

---

## 5. History Management

- **Squash and merge** to main — single commit per PR
- **No force-push** to shared branches
- **Rebase** feature branches on main before PR (optional, keeps history clean)
- **No merge commits** in feature branches — rebase instead

---

## 6. Protected Branches

`main` is protected:

- Requires PR
- Requires CI pass (all 4 jobs)
- Requires 1 approval
- No direct pushes
- No deletion

---

## 7. Tags and Releases

Not yet defined (pre-MVP). Will follow semantic versioning when releases begin.

---

## 8. Cross-References

- **docs/development/contribution-workflow.md** — PR process
- **docs/development/commands.md** — Git commands
- **docs/vibecoding/CLAUDE.md** — No commits without approval

---

_End of Git Workflow. This document is authoritative for version control._
