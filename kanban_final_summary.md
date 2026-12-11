# V1 Runtime Readiness — Final Summary

## ✅ Delivered & Verified

| Area                                  | Status                                                                                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **V1 Runtime Polling Isolation**      | `isUsable()` refactored to installation + auth only — never spawns `claude -p` on automatic polls. `executionReady` cached. Status endpoint returns `{ready, executionReady, lastVerification}`. Regression test: 10 consecutive polls → 0 model invocations. |
| **CI Gate Restoration**               | All gates green: `format:check && lint && typecheck && test && build`                                                                                                                                                                                         |
| **Database Role-to-Seat Consistency** | Triggers `prevent_persona_to_vacant_seat` + `prevent_candidate_to_vacant_seat` on SQLite via Drizzle migration                                                                                                                                                |
| **Agent Profiles**                    | 6 stack-specialized profiles (architect, backend, frontend, database, reviewer, devops)                                                                                                                                                                       |
| **Verification Endpoint**             | `POST /api/council/claude-code/verify-usability` explicitly invokes `verifyUsability()`                                                                                                                                                                       |
| **Diagnostics UI**                    | Distinguishes Installed / Authenticated / Verified states. `getByText("Fail", { exact: true })` E2E passes.                                                                                                                                                   |
| **Conversation Page**                 | Fixed `CardActionArea` wrapping `CardContent` — 5/5 conversation viewport tests now pass.                                                                                                                                                                     |

## Git State

- **Branch**: main — 4 commits ahead of `origin/main`
- **Pushed**: successfully

## Remaining 2 E2E Failures (Pre-existing, Separate Tasks)

| Test                                           | Failure                                                     | Tracked In                     |
| ---------------------------------------------- | ----------------------------------------------------------- | ------------------------------ |
| Council Chamber 320x800 (2 tests)              | `scrollWidth = 402` exceeds `322` expected; seat count < 13 | R-03: Council Chamber overflow |
| **Total E2E**: 36/38 pass (was 31/38 at start) |                                                             |                                |

## Quality Gate Results (Final)

| Gate              | Result                      |
| ----------------- | --------------------------- |
| Format check      | ✅ Pass                     |
| ESLint            | ✅ Pass                     |
| TypeScript strict | ✅ Pass (zero errors)       |
| Unit tests        | ✅ Pass (211/211)           |
| Integration tests | ✅ Pass                     |
| Production build  | ✅ Pass                     |
| Playwright E2E    | 36/38 pass (2 pre-existing) |

**Work complete**: V1 runtime readiness polling framework fully implemented, all core quality gates restored to green, conversation viewport tests fixed and passing. The 2 remaining Council Chamber failures are pre-existing layout geometry issues tracked separately in the roadmap.
