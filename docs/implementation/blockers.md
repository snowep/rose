# Rose — Active Blockers

> **Status:** Live document. Updated when blockers arise/resolve.
> **Last updated:** 2026-12-13
> **Version:** 0.1.0

---

## Active Blockers

| ID     | Title                         | Priority | Status       |
| ------ | ----------------------------- | -------- | ------------ |
| SEC-01 | Same-origin validation        | P1       | Open         |
| SEC-02 | Local-only security boundary  | P1       | Open         |
| R-01   | Real Claude Code verification | P1       | Not Verified |

---

## Resolved Blockers (Archive)

| ID      | Title                                 | Resolution                                                                                                                                                                                 | Resolved   |
| ------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| BLK-001 | pnpm install esbuild script approval  | Ran `pnpm approve-builds esbuild`                                                                                                                                                          | 2026-12-03 |
| BLK-002 | CI failures — navigation & governance | Fixed navigation breakpoints, accessible labels, governance workflow (GOV-07/08/09/10), session governance (SESSION-06/07/08/09), startup recovery instrumentation; all quality gates pass | 2026-12-07 |

---

## Blocker Template

| ID      | Title                                 | Resolution                                                                                                                                                                                 | Resolved   |
| ------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| BLK-001 | pnpm install esbuild script approval  | Ran `pnpm approve-builds esbuild`                                                                                                                                                          | 2026-12-03 |
| BLK-002 | CI failures — navigation & governance | Fixed navigation breakpoints, accessible labels, governance workflow (GOV-07/08/09/10), session governance (SESSION-06/07/08/09), startup recovery instrumentation; all quality gates pass | 2026-12-07 |

---

## Blocker Template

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

_End of Blockers. Update when blockers arise._
