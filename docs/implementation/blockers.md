# Rose — Active Blockers

> **Status:** Live document. Updated when blockers arise/resolve.
> **Last updated:** 2026-12-13
> **Version:** 0.1.0

---

## Active Blockers

| ID     | Title                         | Priority | Status       |
| ------ | ----------------------------- | -------- | ------------ |
| SEC-01 | Same-origin validation        | P1       | Hardening    |
| SEC-02 | Local-only security boundary  | P1       | Resolved     |
| R-01   | Real Claude Code verification | P1       | Not Verified |

> **SEC-01:** Same-origin validation implemented (`assertSameOrigin` in
> `src/lib/auth.ts`), but local-origin normalization treats `localhost`,
> `127.0.0.1`, and `::1` as one logical host, weakening exact same-origin
> checks. Tracked in the Phase 4 security-hardening queue (P2-03); not bundled
> into the current layout task.
>
> **SEC-02:** Local-only boundary resolved in remediation `2dbaa5b` and
> `4e36f09`; boundary enforced in code. Moved to resolved pending verification.
>
> **R-01:** Real authenticated Claude Code execution remains unverified. Runtime
> adapter + mocked tests do not establish successful real CLI execution through
> Rose. Keep open until a real prompt can be submitted, executed, persisted,
> displayed, and recovered after reload (Phase 2 / V1 acceptance).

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
