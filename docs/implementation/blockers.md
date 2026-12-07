# Rose — Active Blockers

> **Status:** Live document. Updated when blockers arise/resolve.
> **Last updated:** 2026-12-07
> **Version:** 0.1.0

---

## Active Blockers

| ID  | Title | Type | Impacted Work | Since | Owner | Status |
| --- | ----- | ---- | ------------- | ----- | ----- | ------ |
| —   | None  | —    | —             | —     | —     | —      |

---

## Resolved Blockers (Archive)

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
