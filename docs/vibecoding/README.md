# Rose — Vibecoding Workflow Documentation

> **Status:** Authoritative. docs/vibecoding/ is authoritative for AI-assisted development workflow.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Purpose

This directory establishes a **repeatable AI-assisted development workflow** for building Rose with Claude Code. It ensures:

- Consistent context for every Claude Code session
- Explicit workflows before/after coding
- Enforced standards (TypeScript, React, MUI, testing, security)
- Traceable decisions via ADRs and documentation updates
- Quality gates that prevent regression

---

## 2. How Developers Use This Documentation

### For a New Session

1. Read `CLAUDE.md` (root) — primary instructions
2. Read `docs/vibecoding/CLAUDE.md` — detailed project instructions
3. Check `docs/implementation/current-status.md` — what's done, what's next
4. Check `docs/implementation/blockers.md` — known issues
5. Review relevant ADRs in `docs/architecture/decisions/`

### Before Coding Any Task

1. Read the relevant PRD.md section and DESIGN.md section
2. Check `docs/vibecoding/phase-execution-template.md` — fill it out
3. Create a todo list with `TodoWrite` tool
4. Identify affected files via `docs/vibecoding/coding-standards.md`

### After Coding

1. Run all quality gates: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build`
2. Update `docs/implementation/current-status.md`
3. Update any affected documentation (PRD, DESIGN, ADRs, API contracts)
4. Complete `docs/vibecoding/phase-execution-template.md` completion report

---

## 3. Required Workflow Before Coding

```
┌─────────────────────────────────────────────────────────────┐
│ 1. READ PRD.md section relevant to task                     │
│ 2. READ DESIGN.md section relevant to task                  │
│ 3. CHECK docs/architecture/decisions/ for relevant ADRs     │
│ 4. READ docs/vibecoding/coding-standards.md                 │
│ 5. FILL OUT phase-execution-template.md for this task       │
│ 6. CREATE todo list with TodoWrite                          │
│ 7. IDENTIFY all files that will be created/modified         │
└─────────────────────────────────────────────────────────────┘
```

**Do not start coding until all 7 steps are complete.**

---

## 4. Required Workflow After Coding

```
┌─────────────────────────────────────────────────────────────┐
│ 1. RUN pnpm format:check                                    │
│ 2. RUN pnpm lint                                            │
│ 3. RUN pnpm typecheck                                       │
│ 4. RUN pnpm test (unit + integration)                       │
│ 5. RUN pnpm test:e2e                                        │
│ 6. RUN pnpm build                                           │
│ 7. IF ANY FAIL: fix, rerun from step 1                      │
│ 8. UPDATE docs/implementation/current-status.md             │
│ 9. UPDATE any affected docs (PRD, DESIGN, ADR, API)         │
│ 10. COMPLETE phase-execution-template.md completion report  │
└─────────────────────────────────────────────────────────────┘
```

**Do not consider a task complete until all 10 steps pass.**

---

## 5. Document Map

| Document                                        | Purpose                          | When to Read         |
| ----------------------------------------------- | -------------------------------- | -------------------- |
| `CLAUDE.md` (root)                              | Primary Claude Code instructions | Every session start  |
| `docs/vibecoding/CLAUDE.md`                     | Detailed project instructions    | Every session start  |
| `docs/vibecoding/coding-standards.md`           | TS/React/MUI/Backend standards   | Before any coding    |
| `docs/vibecoding/agent-workflow.md`             | Subagent coordination            | Multi-file tasks     |
| `docs/vibecoding/prompting-guide.md`            | Prompt structure for Claude Code | When delegating      |
| `docs/vibecoding/testing-guide.md`              | Test requirements                | Before writing tests |
| `docs/vibecoding/code-review-checklist.md`      | Self-review before PR            | Before committing    |
| `docs/vibecoding/definition-of-done.md`         | Completion criteria              | After coding         |
| `docs/vibecoding/bug-and-blocker-management.md` | Bug handling                     | When issues arise    |
| `docs/vibecoding/phase-execution-template.md`   | Task planning template           | Before each task     |

---

## 6. Cross-References

- **PRD.md** — Product requirements (what to build)
- **DESIGN.md** — UI/UX specification (how it looks/behaves)
- **docs/architecture/** — Technical architecture (how it works)
- **docs/implementation/roadmap.md** — Phase sequencing
- **docs/development/** — Development operations

---

_End of Vibecoding README. This document is authoritative for workflow._
