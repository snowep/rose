# Rose — Current Implementation Status

> **Status:** Live document. Updated after every phase/task completion.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. Phase Status Summary

| Stage     | Name                                            | Status         | Progress          | Last Updated | Evidence & Tests                                                                                                                                                                                                                   |
| --------- | ----------------------------------------------- | -------------- | ----------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **V1-1**  | Runtime connectivity                            | ✅ Done        | 100%              | 2026-12-15   | R-01 resolved; execution `514a8aae` (12,203 ms); `tests/unit/runtime-adapter.test.ts` (26), `tests/integration/claude-code-status.test.ts` (3)                                                                                     |
| **V1-2**  | Execution & conversation reliability            | ✅ Done        | 100%              | 2026-12-08   | R0-03 remediation; `tests/integration/migrations.test.ts` (0014), `tests/integration/orchestration.test.ts` (20), `tests/unit/runtime-adapter-lifecycle.test.ts` (15), `tests/integration/orchestration-cli-lifecycle.test.ts` (8) |
| **V1-2b** | Streaming execution & SSE transport             | ✅ Done        | 100%              | 2026-12-17   | R-02 streaming tests; `tests/unit/streaming-execution-events.test.ts` (8), `tests/integration/orchestration-streaming.test.ts` (5), `tests/unit/runtime-adapter-streaming.test.ts` (6)                                             |
| **V1-3**  | Workspace & project management                  | ⏳ Not Started | 0%                | —            | No implementation; no tests                                                                                                                                                                                                        |
| **V1-4**  | Persistent memory & Git integration             | ⏳ Not Started | 0%                | —            | SQLite schema exists for council data; general memory/Git not implemented                                                                                                                                                          |
| **V1-5**  | Council & organizational governance             | 🔄 In Progress | 5 of 7 tasks Done | 2026-12-08   | Voting ✅, quorum ✅, candidate approvals ✅, appointment audit ✅, attendance history ✅; session convening UI ⏳, voting UI ⏳. `tests/unit/governance.test.ts` (24), `tests/integration/governance-api.test.ts` (11)            |
| **V1-6**  | Agent ecosystem & task delegation               | ⏳ Not Started | 0%                | —            | Types exist; no service/repository/API                                                                                                                                                                                             |
| **V1-7**  | Workflow automation & governance (Q96–Q111)     | ⏳ Not Started | 0%                | —            | Documented as planned in PRD §5.8; no implementation                                                                                                                                                                               |
| **V1-8**  | Analytics, optimization & operational hardening | ⏳ Not Started | 0%                | —            | No implementation                                                                                                                                                                                                                  |

> V1-1 and V1-2 are complete and verified by tests and/or real execution proof. V1-2b (streaming) is complete with dedicated test coverage. V1-3 through V1-8 are not implemented. The existence of a UI screen, database table, or type definition for a later stage does not count as proof of completion.

---

## 2. Stage V1-1: Runtime connectivity — Done

### ✅ Delivered

- [x] Package.json with pinned dependencies (Next.js 15.1, React 19, MUI 9.6.0, pnpm 12.25)
- [x] TypeScript strict config (noUncheckedIndexedAccess, noUnusedLocals/Params)
- [x] ESLint (next/core-web-vitals + custom import restrictions)
- [x] Prettier with organize-imports plugin
- [x] Next.js 15 App Router structure
- [x] MUI v9 theme with CSS variables, dark mode, division color tokens
- [x] ThemeRegistry provider (AppRouterCacheProvider + ThemeProvider + CssBaseline)
- [x] Root layout + home page with AppShell organism
- [x] Atomic Design: Logo atom, AppShell organism
- [x] GET `/api/health` endpoint with Zod env validation
- [x] Vitest config + unit tests (env validation, app config)
- [x] Playwright config + E2E tests (app loads, health endpoint, no console errors)
- [x] GitHub Actions CI workflow (4 parallel jobs)
- [x] Documentation foundation (13 files: PRD, DESIGN, architecture, vibecoding, development)
- [x] SQLite + Drizzle persistence layer (migrations `drizzle/0000-0016`, schema in `src/db/schema.ts`)
- [x] Claude Code runtime adapter (`src/domains/council/runtime/claude-code-adapter.ts`): subprocess invocation of `claude` CLI with abort signaling for cancellation
- [x] `GET /api/council/claude-code/status` reports three-tier readiness (installed / authenticated / executionReady)
- [x] `POST /api/council/claude-code/verify-usability` triggers a real prompt execution
- [x] R0-01: Real authenticated prompt executed via `claude -p` through Rose's pipeline — execution `514a8aae` completed in 12,203 ms, response from `agent-steve-jobs`, persisted in SQLite, survived reload + full restart (2026-12-15)
- [x] R0-02 Runtime audit remediation: env leakage fix, `verifyUsability()`/`isUsable()`, staged termination, configurable path (2026-12-08)
- [x] R0-03 Council orchestration audit remediation: duplicate prevention partial unique index, `error_type` column, `awaitExecution`, cancel access control, error sanitization (2026-12-08)
- [x] R0-05 Claude Code communication test automation: fake CLI fixture, 23 deterministic tests (2026-12-08)
- [x] Council Seat Foreign-Key Constraints: migration `0016`, FK enforcement with `PRAGMA foreign_keys = OFF` during migrator (2026-12-11)
- [x] P0-01 Playwright E2E session state isolation fix: retry-based cleanup, disambiguated locators, `waitForLoadState("networkidle")` (commit `eee2058`, 2026-12-17)

### ✅ Verified

- V1-1 exit criteria fully verified: real authenticated prompt end-to-end with reload + restart recovery (R-01, 2026-12-15)

---

## 3. Stage V1-2: Execution & conversation reliability — Done

### ✅ Delivered

- Atomic duplicate-prevention for concurrent member+trigger dispatch (partial unique DB index)
- Terminal row retry escape hatch (failed/completed/cancelled rows may be retried)
- Error classification (unavailable, auth, permission, timeout, execution, cancelled) persisted to DB via `error_type` column
- `awaitExecution` with configurable timeout cap (504 on expiry, execution completes asynchronously)
- Cancellation access control (reject cancel when conversation missing/inactive)
- Sanitized error responses (no member IDs, seat numbers, agent IDs leaked to clients)
- Startup recovery of interrupted discussions

### ✅ Verified

- `tests/integration/migrations.test.ts`: 5 tests for 0014 (error_type column, partial unique index, unique-violation blocking, terminal-row retry escape hatch, error_type round-trip)
- `tests/integration/orchestration.test.ts`: execution record contract, atomic duplicate prevention under 8-way concurrency, awaitExecution (completion + timeout), cancelExecution access control, errorType persistence
- `tests/unit/council-claude-code-status.test.ts`: shape + real availability check for the status route
- `tests/unit/runtime-adapter.test.ts`: 26 tests (checkAvailability/verifyUsability/isUsable)
- `tests/integration/orchestration-cli-lifecycle.test.ts`: 8 end-to-end tests through fake CLI

---

## 4. Stage V1-2b: Streaming execution & SSE transport — Done

### ✅ Delivered

- `invokeStreaming` on Claude Code runtime adapter: stdout chunks via `onChunk` callback with sequential `chunkIndex`, terminal state (`isFinal=true`), cancellation via `AbortSignal` with `SIGTERM` → grace → `SIGKILL`
- In-memory event bus (`src/domains/council/streaming-execution-events.ts`): chunk buffer per execution, replay-after-chunk-index for SSE reconnection, terminal state delivery to late-joining subscribers, automatic cleanup when no subscribers remain
- Orchestration integration: `startStreamingExecution` with `onChunk` callback, `subscribeToExecutionStream`, `getExecutionTerminalState`, `getExecutionLastChunkIndex`, `clearExecutionStream`, `clearExecutionStreamIfEmpty`

### ✅ Verified

- `tests/unit/streaming-execution-events.test.ts` (8 tests): ordered events, replay cursors, terminal state buffering, multiple subscribers, late joiner terminal state, reconnection replay, clear-if-empty semantics
- `tests/integration/orchestration-streaming.test.ts` (5 tests): streaming through `startStreamingExecution` with persisted completion, terminal state for late subscribers, multiple subscribers receiving terminal event, subscriber disconnect + cleanup, unconditional clear
- `tests/unit/runtime-adapter-streaming.test.ts` (6 tests): `invokeStreaming` chunks via `onChunk`, timeout error, cancellation terminates subprocess with `isFinal=true`, process delay, completion

---

## 5. Stage V1-5: Council & organizational governance — In Progress (5 of 7 tasks)

**Goal:** 11-seat Council with founder quorum, candidate approvals, and organizational structure.

### Measurable task breakdown

| Task                                              | Status                   | Evidence                                                                                                                                                                                     |
| ------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Voting & quorum logic                             | ✅ Done                  | `tests/unit/governance.test.ts` (24), `tests/integration/governance-api.test.ts` (11)                                                                                                        |
| Candidate nomination & founder approval (3-of-4)  | ✅ Done                  | `tests/integration/governance-api.test.ts` (11)                                                                                                                                              |
| Candidate appointment audit                       | ✅ Done                  | `tests/integration/candidate-appointment.test.ts` (5)                                                                                                                                        |
| Attendance history & quorum from actual attendees | ✅ Done                  | `tests/integration/council-session-transaction.test.ts` (5)                                                                                                                                  |
| Quorum from actual attendees (`leftAt == null`)   | ✅ Done                  | `tests/integration/seat-protection.test.ts` (9)                                                                                                                                              |
| Session convening UI                              | 🔄 Partially implemented | Session creation, activation, completion, candidate nomination, candidate evaluation, candidate status display, session history all present in `src/app/council/page.tsx`; voting UI pending |
| Voting UI                                         | ⏳ Not Started           | No vote submission or results display exists yet                                                                                                                                             |

**Progress: 5 of 7 tasks complete (~71%).**

---

## 6. Historical Phase Reports (preserved)

### Phase 0: Foundation — Complete (2026-12-03)

The original Phase 0–4 phase model has been superseded by the V1-1 through V1-8 roadmap structure. The following historical reports are preserved for reference:

- Package.json with pinned dependencies, TypeScript strict config, ESLint, Prettier
- Next.js 15 App Router structure, MUI v9 theme, ThemeRegistry provider
- Root layout + home page with AppShell organism
- GET `/api/health` endpoint, Vitest config, Playwright config, GitHub Actions CI
- Documentation foundation

### Historical: Task 2-5 / Task 5 / Task 3 & 6 / Phase 1 (superseded)

These historical entries describe work that is now subsumed into V1-1/V1-2 status above. They are preserved for reference only and should not be treated as current status.

---

## 6. Technical Debt / Known Limitations

| Item                 | Description                                                    | Stage to Address |
| -------------------- | -------------------------------------------------------------- | ---------------- |
| No authentication    | MVP is local-only; auth deferred                               | V1-2+            |
| No real-time updates | SSE streaming implemented for executions; broader SSE deferred | V1-2+            |
| Light theme          | Dark default per DESIGN.md; light mode optional, deferred      | V1-2+ (ADR-003)  |
| No bundle analysis   | Not configured yet                                             | V1-8             |
| Division persistence | Division repository is in-memory (explicitly deferred)         | V1-2+            |
| Agent registry page  | Not implemented yet                                            | V1-6             |

---

## 7. R0-02 Runtime Audit Remediation — Complete (2026-12-08)

- **Env leakage (P0-1):** Replaced `env: { ...process.env, ... }` with a minimal allowlist (`PATH`, `HOME`, `USERPROFILE`/`SystemRoot` on Windows, plus `CLAUDE_CODE_NON_INTERACTIVE=1`). Credentials are never inherited by the child.
- **Usability verification:** Added `verifyUsability()` (runs a trivial non-interactive `claude -p "Hello"` with a short timeout, classified result) and `isUsable()` (availability + usability). `checkAvailability()` is kept, documented as installation-only (`--version` proves installation, not authentication), now bounded by a timeout.
- **Process lifecycle:** `invoke()` uses a `settled` flag so exactly one resolution wins (no timeout/abort/close race); staged termination `SIGTERM` → grace period → `SIGKILL` fallback; `ENOENT` spawn errors classified as `unavailable` (not `execution`); executable path validated before spawn.
- **Configurable path:** constructor accepts a path; explicit paths are validated once and cached; bare `"claude"` resolves via PATH.
- **Tests:** deterministic unit tests in `tests/unit/runtime-adapter.test.ts` (26 tests) using a fake CLI fixture at `tests/fixtures/fake-cli.exe` (source `tests/fixtures/fake-cli.cs`, compiled PE because Node on Windows cannot spawn `.js`/`.bat` directly). Covers spawn failure, missing CLI, auth failure, permission, non-zero exit, timeout, cancellation, duplicate-completion prevention, and env-leakage prevention.
- **Results:** 26/26 unit tests pass; the two owned files typecheck clean and pass Prettier. The broader `pnpm test`/`pnpm typecheck` gate is currently blocked by pre-existing errors in sibling-owned integration files (missing `error_type` SQLite column) unrelated to this change.

---

## 8. R0-03 Council Orchestration Audit Remediation — Complete (2026-12-08)

P0 reliability/security fixes to the council communication flow (no second AI runtime, MCP, or direct Anthropic API introduced; Claude Code CLI remains the only runtime):

**Database (migration `drizzle/0014_execution_error_type_and_dedup_idx.sql`, registered in `drizzle/meta/_journal.json`, schema updated in `src/db/schema.ts` + `drizzle/schema.ts`):**

- **DB-01:** Partial unique index `executions_unique_member_trigger_idx` on `executions(member_id, triggering_message_id) WHERE status IN ('queued', 'running')` — duplicate prevention at the database level; terminal rows may be retried.
- **DB-02:** `error_type` text column on `executions` — structured error category replaces parsing `error_message**.

**`src/domains/council/orchestration.ts`:**

- **Duplicate prevention:** `startExecutionFromMessage` now inserts atomically and, on unique violation, returns the existing record — no select-then-insert race. Returns a fully populated `ExecutionRecord` (added `retryCount`, `maxRetries`, `timeoutMs`, `createdAt`, `updatedAt` to the interface).
- **runExecution:** no longer fire-and-forget; the invocation promise is tracked in `inFlightExecutions`. New `awaitExecution(executionId, { timeoutMs })` awaits completion via the tracked promise or by polling the DB (survives restart). Unexpected errors persist a terminal `failed` row instead of leaving executions forever-queued.
- **cancelExecution:** access check — rejects cancellation when the execution's conversation is missing or not active.
- **errorType:** persisted from `RuntimeResult.errorType` on failure; `toExecutionRecord` reads the column (string-parsing fallback removed).
- **Error sanitization:** all error messages that reach clients are free of member IDs, seat numbers, and agent IDs.

**Tests:**

- `tests/integration/migrations.test.ts`: 5 new tests for 0014
- `tests/integration/orchestration.test.ts`: new suites for execution record contract, atomic duplicate prevention under 8-way concurrency, awaitExecution (completion + timeout), cancelExecution access control, and errorType persistence
- `tests/unit/council-claude-code-status.test.ts`: shape + real availability check
- `tests/unit/runtime-adapter.test.ts`: sibling-owned suite covering checkAvailability/verifyUsability/isUsable (26 tests)

---

## 9. R0-05 Claude Code Communication Test Automation — Complete (2026-12-08)

Deterministic tests for the Claude Code communication workflow using a fake CLI fixture (no real Claude Code credentials required).

**Fake CLI fixture:** `tests/fixtures/fake-claude-cli.js` (Node script) + `tests/fixtures/claude.cmd` (Windows shim). Mimics `claude --version` and `claude -p <prompt>`. Behavior controlled via `FAKE_CLAUDE_MODE` (succeed/auth/fail/exit-nonzero/timeout/slow-succeed) and `FAKE_CLAUDE_DELAY_MS`, so every lifecycle path is deterministic.

**Tests added (23, all passing):**

- `tests/unit/runtime-adapter-lifecycle.test.ts` (15): spawn success, `CLAUDE_CODE_NON_INTERACTIVE=1` passed without parent-env mutation, spawn failure (missing CLI → `execution`), `checkAvailability` unavailable/available, auth failure → `auth`, non-zero exit → `execution`, exit code 3 → `execution`, timeout → `timeout`, cancellation → `cancelled`, single resolution per invocation, concurrent invocation isolation, real fixture spawn via `node`.
- `tests/integration/orchestration-cli-lifecycle.test.ts` (8): end-to-end execution through fake CLI with persisted response, duplicate execution prevention (single CLI spawn, single row), cancellation terminates process + records cancelled, failure persistence (execution/auth/timeout), persistence across engine restart, startup recovery of interrupted discussions.

**Results:** 23/23 tests pass; owned files typecheck clean, pass ESLint and Prettier.

---

## 10. Council Seat Foreign-Key Constraints — Complete (2026-12-11)

- **`src/db/schema.ts`**: added `references(() => councilSeats.seat, { onDelete: "restrict" })` on `councilMembers.seat` and `candidates.proposedSeat`.
- **`drizzle/0016_sticky_eddie_brock.sql`** (journal entry 16 / migration step 17): table rebuilds applying both FOREIGN KEYs.
- **`src/db/index.ts`**: `migrate()` now runs with `PRAGMA foreign_keys = OFF` around the migrator and re-enables enforcement after.

---

## 11. R-01 Real Claude Code Execution Verification — Complete (2026-12-15)

Resolves blocker **R-01**. A real authenticated prompt traveled the full Rose pipeline without manual terminal execution:

| Step                 | Result                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Executable detection | `C:\Users\L\.local\bin\claude.exe` v2.1.347 via PATH (adapter `%LOCALAPPDATA%` candidates miss this install path, fall back to bare `"claude"`)          |
| Authentication       | `claude auth status` → loggedIn (oauth_token); adapter `checkAuthentication` under minimal env → `authenticated: true`                                   |
| Prompt submission    | `POST /api/council/conversations/522f8237…/messages` `{"content":"Say exactly: ROSE_P1_01_OK","targetMemberId":"agent-steve-jobs","awaitResponse":true}` |
| Real response        | `ROSE_P1_01_OK` from `agent-steve-jobs`; execution `514a8aae` **completed** in 12,203 ms                                                                 |
| Persistence          | Response message `02ece5e3` + execution record in SQLite                                                                                                 |
| Reload               | Re-fetched messages/executions — present                                                                                                                 |
| Restart recovery     | Dev server killed (PID 10564), restarted; re-fetched — still present                                                                                     |
| Runtime status       | `{installed:true, authenticated:true, version:"2.1.347 (Claude Code)"}`                                                                                  |

---

## 12. Current Verified Blockers

| ID     | Area              | Status    | Evidence                                                                                                                                                                                                                                               |
| ------ | ----------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SEC-01 | Origin validation | Hardening | Same-origin validation implemented (`assertSameOrigin` in `src/lib/auth.ts`), but local-origin normalization treats `localhost`, `127.0.0.1`, and `::1` as one logical host, weakening exact same-origin checks. Tracked for security hardening queue. |

---

## 13. Cross-References

- **docs/implementation/roadmap.md** — Phase sequencing
- **docs/implementation/blockers.md** — Active blockers
- **docs/vibecoding/phase-execution-template.md** — Phase 0 execution record

---

_End of Current Status. Update after every phase completion._
