# Rose — Active Blockers

> **Status:** Live document. Updated when blockers arise/resolve.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## Active Blockers

| ID     | Title                         | Priority | Status   |
| ------ | ----------------------------- | -------- | -------- |
| SEC-01 | Same-origin validation        | P1       | Resolved |
| SEC-02 | Local-only security boundary  | P1       | Resolved |
| R-01   | Real Claude Code verification | P1       | Resolved |

> **SEC-01:** Same-origin validation resolved — `normalizeHostname()` removed from `assertSameOrigin` in `src/lib/auth.ts`. Origin hostname compared against Host header hostname using exact equality (loopback-equivalent hostnames like `localhost` vs `127.0.0.1` are NOT treated as the same host). IPv6 `[::1]` bracket handling added via `stripBrackets()`. Tests updated for exact equality + IPv6 support. All quality gates pass (typecheck, lint, 283 tests).
>
> **SEC-02:** Local-only boundary resolved in remediation `2dbaa5b` and
> `4e36f09`; boundary enforced in code. Moved to resolved pending verification.
>
> **R-01:** Resolved 2026-12-15 (P1-01). Real authenticated Claude Code execution
> verified end-to-end through Rose's pipeline on Windows: executable detected
> (`C:\Users\L\.local\bin\claude.exe` v2.1.347 via PATH; adapter's
> `%LOCALAPPDATA%` candidates miss this install path and fall back to bare
> `"claude"`), authentication inherited from the authenticated environment
> (`authenticated: true` via `claude auth status` oauth_token),
> prompt `Say exactly: ROSE_P1_01_OK` submitted via
> `POST /api/council/conversations/{id}/messages` with `awaitResponse=true`
> → real `claude -p` subprocess returned `ROSE_P1_01_OK` from
> `agent-steve-jobs` (execution `514a8aae`, completed, 12,203 ms), persisted in
> SQLite, survived reload re-fetch and full Rose restart (PID kill + restart).
>
> _Note:_ cold `claude -p` latency here is ~59 s standalone; a first attempt hit
> the 120 s execution timeout (execution `fef5f0e9` failed, errorType `timeout`)
> before the successful retry. The messages route's 30 s `awaitResponse` wait is
> shorter than real cold-start latency (504 on expiry; execution completes
> asynchronously and persists regardless).

---

## Resolved Blockers (Archive)

| ID      | Title                                 | Resolution                                                                                                                                                                                    | Resolved   |
| ------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| BLK-001 | pnpm install esbuild script approval  | Ran `pnpm approve-builds esbuild`                                                                                                                                                             | 2026-12-03 |
| BLK-002 | CI failures — navigation & governance | Fixed navigation breakpoints, accessible labels, governance workflow (GOV-07/08/09/10), session governance (SESSION-06/07/08/09), startup recovery instrumentation; all quality gates pass    | 2026-12-07 |
| R-01    | Real Claude Code verification         | Real authenticated prompt executed through Rose's pipeline (execution `514a8aae` completed, response `ROSE_P1_01_OK` from `agent-steve-jobs`), persisted in SQLite, survived reload + restart | 2026-12-15 |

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
