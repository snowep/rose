# Rose — Bug and Blocker Management

> **Status:** Authoritative. docs/vibecoding/bug-and-blocker-management.md governs issue handling.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Bug Classification

| Severity     | Definition                                 | SLA (Local Dev)            | Example                                             |
| ------------ | ------------------------------------------ | -------------------------- | --------------------------------------------------- |
| **Critical** | Data loss, security breach, app unusable   | Fix immediately            | Audit log corruption, secret exposure               |
| **High**     | Major feature broken, no workaround        | Fix same session           | Council session cannot convene, task creation fails |
| **Medium**   | Feature partially works, workaround exists | Fix before next feature    | Responsive layout broken on tablet, slow query      |
| **Low**      | Cosmetic, minor UX, enhancement            | Track, fix when convenient | Typo, color slightly off, missing tooltip           |

| Priority | Definition                               |
| -------- | ---------------------------------------- |
| **P0**   | Blocks current task — must fix now       |
| **P1**   | Blocks next task — fix before proceeding |
| **P2**   | Important but not blocking — schedule    |
| **P3**   | Nice to have — backlog                   |

---

## 2. Root Cause Analysis

**Required for Critical/High bugs:**

```markdown
## Bug Report: [Title]

### Severity / Priority

Critical / P0

### Description

[What happened vs. expected]

### Reproduction Steps

1. [Step 1]
2. [Step 2]
3. [Observe failure]

### Root Cause

[5 Whys analysis — trace to source]

### Fix

[Minimal change addressing root cause]

### Verification

- [ ] Unit test added for regression
- [ ] Integration test added if API
- [ ] E2E test added if user-facing
- [ ] Manual verification steps

### Prevention

[What changes prevent recurrence — ADR, lint rule, test pattern]
```

---

## 3. Reproduction Requirements

**Every bug report must include:**

- [ ] Minimal reproduction steps (numbered)
- [ ] Expected vs. actual behavior
- [ ] Environment (Node, pnpm, OS, browser)
- [ ] Error messages / stack traces / console output
- [ ] Screenshots if visual
- [ ] Git commit where introduced (if known)

**No reproduction = no fix.** Cannot verify without reproduction.

---

## 4. Resolution Verification

| Bug Type      | Verification Required             |
| ------------- | --------------------------------- |
| Critical/High | Unit + Integration + E2E + Manual |
| Medium        | Unit + Integration (or E2E if UI) |
| Low           | Unit or Manual                    |

**All fixes must:**

- Pass full test suite (`pnpm test && pnpm test:e2e`)
- Not introduce new failures
- Include regression test

---

## 5. Blocker Reporting

**Blocker = Cannot proceed on planned work due to external dependency or unresolved issue.**

```markdown
## Blocker: [Title]

### Impacted Work

[Task/feature blocked]

### Blocker Type

- [ ] External dependency (API, service, review)
- [ ] Architectural decision needed (ADR)
- [ ] Design ambiguity (DESIGN.md unclear)
- [ ] Infrastructure (CI, build, deploy)
- [ ] Skill/knowledge gap

### Details

[What is needed, from whom, by when]

### Workaround

[Partial progress possible? Alternative approach?]

### Escalation

[Who to notify, deadline for response]
```

---

## 6. Escalation Rules

| Situation                   | Escalate To                   | Timeframe             |
| --------------------------- | ----------------------------- | --------------------- |
| Blocker unresolved >4 hours | Human (Principal)             | Immediate             |
| Critical bug in main branch | Human + CI rollback           | Immediate             |
| Architectural disagreement  | Human (reference ADR process) | Before implementation |
| Security issue              | Human + security review       | Immediate             |
| Scope creep detected        | Human (reference PRD)         | Before coding         |

---

## 7. Blocker Tracking

**Location:** `docs/implementation/blockers.md`

```markdown
# Active Blockers

| ID      | Title   | Type   | Impacted Work | Since      | Owner  | Status                    |
| ------- | ------- | ------ | ------------- | ---------- | ------ | ------------------------- |
| BLK-001 | [Title] | [Type] | [Task]        | 2026-12-03 | [Name] | [Open/Resolving/Resolved] |

# Resolved Blockers (Archive)

| ID  | Title | Resolution | Resolved |
| --- | ----- | ---------- | -------- |
```

Update daily during active development.

---

## 8. Cross-References

- **docs/vibecoding/definition-of-done.md** — Bug fix completion criteria
- **docs/vibecoding/phase-execution-template.md** — Blocker section in task plan
- **docs/implementation/blockers.md** — Active blocker log
- **docs/architecture/decisions/** — ADRs for architectural blockers

---

_End of Bug and Blocker Management. This document is authoritative for issue handling._
