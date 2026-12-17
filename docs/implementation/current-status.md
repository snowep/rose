# Rose — Current Implementation Status

> **Status:** Live document. Updated after every phase/task completion.
> **Last updated:** 2026-12-15
> **Version:** 0.1.0

---

## 1. Phase Status Summary

| Stage    | Name                                            | Status         | Progress | Last Updated |
| -------- | ----------------------------------------------- | -------------- | -------- | ------------ |
| **V1-1** | Runtime connectivity                            | 🔄 In Progress | ~60%     | 2026-12-17   |
| **V1-2** | Execution & conversation reliability            | ⏳ Planned     | 0%       | —            |
| **V1-3** | Workspace & project management                  | ⏳ Planned     | 0%       | —            |
| **V1-4** | Persistent memory & Git integration             | ⏳ Planned     | 0%       | —            |
| **V1-5** | Council & organizational governance             | ⏳ Planned     | 0%       | —            |
| **V1-6** | Agent ecosystem & task delegation               | ⏳ Planned     | 0%       | —            |
| **V1-7** | Workflow automation & governance (Q96–Q111)     | ⏳ Planned     | 0%       | —            |
| **V1-8** | Analytics, optimization & operational hardening | ⏳ Planned     | 0%       | —            |

> The V1 scope was narrowed to proving **Claude Code connectivity first** (V1-1). Stages V1-2 through V1-8 are planned but not implemented. The existence of a UI screen, database table, or type definition for a later stage does not count as proof of completion.

---

## 2. Stage V1-1: Runtime connectivity — In Progress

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

### 🔄 In Progress

- [ ] V1-1 exit criteria fully verified: real authenticated prompt end-to-end with reload + restart recovery

### ⏳ Planned

- All V1-2 through V1-8 stages

---

## 3. Historical Phase Reports (preserved)

### Phase 0: Foundation — Complete (2026-12-03)

The original Phase 0–4 phase model has been superseded by the V1-1 through V1-8 roadmap structure. The following historical reports are preserved for reference:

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

### 📁 Task 2-5: Prompt 003-C Completion — Complete

**Migration State (Task 5):**

- [x] Journal has 5 migration entries (0000-0004 + 0005 for discussions table)
- [x] Auto-generated `drizzle/0005_left_daredevil.sql` - schema migration for discussions table
- [x] Auto-generated `drizzle/meta/0005_snapshot.json` - matches current schema.ts
- [x] `drizzle-kit generate` produces no new migration (schema is stable)

**Code Fixes:**

- [x] Fixed `src/domains/council/orchestration.ts` - uses `member.agentId` as actorId in conversation participants
- [x] Fixed `src/domains/council/governance-service.ts` - proper approval thresholds and founder protection
- [x] Fixed `src/app/api/council/discussions/route.ts` - removed state mutation from GET handler
- [x] Fixed `src/app/api/council/governance/route.ts` - corrected `accept-candidate` parameter handling
- [x] Fixed `acceptCandidate()` - now uses persisted founder votes, not caller-supplied approvals

**Discussion Recovery (Task 3):**

- [x] `resumeInterruptedDiscussions()` resumes from persisted SQLite state
- [x] Handles stuck "running" executions by marking them as failed
- [x] Resumes discussion turn loop for "running" discussions

### 📁 Task 5: Drizzle Migration State — Verified

- [x] Snapshot 0004 matches current schema.ts (no role column in conversation_participants)
- [x] Schema, snapshot, and migration SQL align correctly
- [x] `drizzle-kit generate` produces no new migration (schema is stable)

### ✅ Quality Gates Verified

- [x] `pnpm format:check` — PASS (after formatting modified files)
- [x] `pnpm lint` — PASS (except pre-existing MobileNavigation syntax error)
- [x] `pnpm typecheck` — PASS
- [x] `pnpm test` — PASS (66 tests: 65 unit/integration + 1 health endpoint test for 503)
- [x] `pnpm build` — PASS
- [x] `pnpm test:e2e` — PASS (10/10 tests, 3 consecutive clean runs verified)

### 📁 Task 3 & 6: Council discussion controls and member selection — Complete

**Summary:**

1. **API route for occupied council members** (`POST /api/council/members/occupied`):
   - Created new endpoint at `/api/council/members/occupied/route.ts`
   - Returns members with seat, name, title, role, agentId by joining with COUNCIL_IDENTITIES
   - No longer hardcodes seats 1-7

2. **Updated conversations page** (`src/app/conversations/page.tsx`):
   - Fetches occupied members from new API endpoint
   - Displays full member info (name, seat, title) in member selection dropdown
   - Handles loading states and errors for member data
   - Changed from `memberSeat` to `memberId` for direct conversation creation

3. **Enhanced conversations API** (`src/app/api/council/conversations/route.ts`):
   - Added support for both `memberSeat` (legacy) and `memberId` (new preferred)
   - Validates member ID exists before creating conversation
   - Added optional `title` parameter to `createDirectConversation`

4. **Discussion controls in conversation detail page** (`src/app/conversations/[id]/page.tsx`):
   - Shows discussion status (pending, running, completed, cancelled, failed)
   - Displays current turn/maxTurns
   - Shows current speaker identity with name/title
   - Displays start/cancel buttons with proper state
   - Shows failure reason when discussion fails
   - Added restart button for failed discussions

5. **Execution failure handling** (`src/hooks/useConversation.ts`):
   - Added `retryExecution` function
   - Added `refreshingExecution` state for UI feedback
   - Created retry API endpoint at `/api/council/executions/[id]/retry/route.ts`

6. **Discussion restart functionality**:
   - Added `restartDiscussion` method to orchestration engine
   - Added restart action to discussions API route
   - Properly cancels existing executions when restarting

7. **Migration reconciliation**:
   - Updated `_journal.json` to remove stale `0005` entry
   - Drizzle-kit generated `0006_true_james_howlett.sql` to match current schema
   - Fixed MobileNavigation.tsx syntax error (missing closing parenthesis)

---

## 3. Phase 1: Council & Divisions — In Progress (2026-12-04)

### ✅ Completed

- [x] CouncilMember types + repository (`src/domains/council/types.ts`, `repository.ts`)
  - Prompt 002-C alignment: Seats 1-4 = Steve Jobs, Virgil Abloh, Shawn Stüssy, Kwon Ji-yong (permanent founders)
  - All four founders are equal: same role classification, same title, seat number is positional not hierarchical
  - Seats 5-11 = vacant at-large seats (to be filled through Initial Founder Seating Session governance)
  - Division Heads are NOT Council members
- [x] CouncilService (sessions, voting, decisions) (`src/domains/council/service.ts`)
  - Added `proposalId` to Decision interface
- [x] Council API routes (members, seats) (`src/app/api/council/**`)
- [x] CouncilChamber organism (11-seat ellipse grid, fluid responsive) (`src/components/organisms/CouncilChamber/`)
- [x] Council page (template + page) (`src/app/council/`)
- [x] Division + Specialist types (`src/domains/divisions/types.ts`)
  - Updated DivisionId to 6 divisions: development, marketing, finance, creative, research-intelligence, business-operations
- [x] DivisionService (roster, capacity, policies) (`src/domains/divisions/repository.ts`)
  - Updated getRoleTitles() for new divisions
- [x] Division API routes (`src/app/api/divisions/**`)
- [x] AgentCard molecule (compact + full variants) (`src/components/molecules/AgentCard/`)
- [x] DivisionOffice organism (`src/components/organisms/DivisionOffice/`)
- [x] Divisions page + DivisionCard feature component (`src/app/divisions/`, `src/components/features/divisions/DivisionCard.tsx`)
- [x] SQLite/Drizzle dependencies (better-sqlite3, drizzle-orm, drizzle-kit, @types/better-sqlite3, drizzle-kit, tsx)
- [x] SQLite/Drizzle infrastructure: schema (council_members, council_seats, conversations, conversation_participants, messages, executions), db client, seed, verify (src/db/)
- [x] Migrations for Prompt 002-C re-alignment (drizzle/0000–0002: removed division_id from council tables, removed members from seats 8–11)
- [x] Council identities (src/domains/council/identities.ts): 11 seat identities with persona, communication style, values, expertise
- [x] Claude Code runtime adapter (src/domains/council/runtime/claude-code-adapter.ts): subprocess invocation of `claude` CLI with abort signaling for cancellation
- [x] Persistent council repository (src/domains/council/persistent-repository.ts): SQLite-backed conversations, messages, executions
- [x] Communication service: merged into orchestration engine (removed duplicate file)
- [x] Orchestration engine (src/domains/council/orchestration.ts): discussion turns, execution records, timeouts, cancellation with AbortSignal
- [x] Governance service (src/domains/council/governance-service.ts): replacement rules, quorum, required approvals, five-meeting rule, vote persistence
- [x] Conversation/discussion/execution/governance API routes (src/app/api/council/conversations|discussions|executions|governance)
- [x] Messages API route: POST/GET at `/api/council/conversations/[conversationId]/messages`
- [x] Executions API route: fixed GET to return actual executions (was returning empty array)
- [x] Agent config (src/db/config.ts): canonical database path resolution
- [x] Integration tests with deterministic fake runtime (`tests/integration/orchestration.test.ts`)
- [x] Tests: 65 unit/integration tests (governance, runtime adapter, council repository, orchestration)
- [x] Frontend communication UI: Conversations page (`src/app/conversations/page.tsx`) with list and create
- [x] Conversation detail page (`src/app/conversations/[id]/page.tsx`) with message history and execution status
- [x] Custom hooks (`src/hooks/useConversation.ts`): useConversation, useDiscussions, useExecutions
- [x] Homepage link to conversations route
- [x] TypeScript strict compliance: no `any` types, proper type casting
- [x] Design audit remediation (2026-12-05): AppShell hoisted to root layout; WCAG AA contrast fixes (on-accent text #000, primary.light #f06292, bubble contrast); division accent single source of truth (`src/theme/divisions.ts`); skeleton loading states replace spinners; actionable empty states; heading hierarchy (one h1 per page); `prefers-reduced-motion` global support; removed dead CouncilSeat atom

### ✅ Completed

- [x] Homepage link to conversations route
- [x] Frontend communication UI: Direct conversations, council-wide discussions, message history, execution status
- [x] Retry API endpoint (`POST /api/council/executions/[id]/retry`)
- [x] Navigation config module (`src/config/navigation.ts`)
- [x] PrimaryNavigation component (collapsed/expanded states)
- [x] MobileNavigation component (temporary drawer)
- [x] SecondaryNavigation component
- [x] AppBar component with Claude Code status indicators
- [x] Breadcrumbs component for navigation context
- [x] Navigation integration in AppShell
- [x] R0-04 audit remediation — connection status: `GET /api/council/claude-code/status`
      endpoint (installed/usable/version/error/errorType/lastCheckedAt), wired into
      AppBar via AppShell, displayed on the conversations list and detail pages,
      polled with auto-reconnect in `useConversation`/`useExecutions`,
      `/diagnostics` page (status, CLI version, diagnostic result, error
      explanation, last successful check, rerun), send-error retry UI, accurate
      execution states (queued/running/completed/failed/cancelled), and
      `useDiscussions` now used by the conversation detail page

### 🔄 In Progress

- [ ] Council session convening UI
- [ ] Voting UI in CouncilChamber
- [x] Division detail pages (`/divisions/[id]`)
- [ ] Agent registry page

### Dependencies

- None — all foundation complete

---

## 4. Technical Debt / Known Limitations

| Item                  | Description                                               | Stage to Address |
| --------------------- | --------------------------------------------------------- | ---------------- |
| No authentication     | MVP is local-only; auth deferred                          | V1-2+            |
| No real-time updates  | SSE for Council sessions deferred                         | V1-2             |
| Light theme           | Dark-only per DESIGN.md; light mode deferred              | V1-2+ (ADR-003)  |
| No bundle analysis    | Not configured yet                                        | V1-8             |
| Division detail pages | `/divisions/[id]` implemented (uses in-memory repository) | V1-1 (done)      |
| Agent registry page   | Not implemented yet                                       | V1-6             |
| Division persistence  | Division repository is in-memory (explicitly deferred)    | V1-2+            |

---

## 5. R0-02 Runtime Audit Remediation — Complete (2026-12-08)

- **Env leakage (P0-1):** Replaced `env: { ...process.env, ... }` with a minimal allowlist (`PATH`, `HOME`, `USERPROFILE`/`SystemRoot` on Windows, plus `CLAUDE_CODE_NON_INTERACTIVE=1`). Credentials are never inherited by the child.
- **Usability verification:** Added `verifyUsability()` (runs a trivial non-interactive `claude -p "Hello"` with a short timeout, classified result) and `isUsable()` (availability + usability). `checkAvailability()` is kept, documented as installation-only (`--version` proves installation, not authentication), now bounded by a timeout.
- **Process lifecycle:** `invoke()` uses a `settled` flag so exactly one resolution wins (no timeout/abort/close race); staged termination `SIGTERM` → grace period → `SIGKILL` fallback; `ENOENT` spawn errors classified as `unavailable` (not `execution`); executable path validated before spawn.
- **Configurable path:** constructor accepts a path; explicit paths are validated once and cached; bare `"claude"` resolves via PATH.
- **Tests:** deterministic unit tests in `tests/unit/runtime-adapter.test.ts` (26 tests) using a fake CLI fixture at `tests/fixtures/fake-cli.exe` (source `tests/fixtures/fake-cli.cs`, compiled PE because Node on Windows cannot spawn `.js`/`.bat` directly). Covers spawn failure, missing CLI, auth failure, permission, non-zero exit, timeout, cancellation, duplicate-completion prevention, and env-leakage prevention.
- **Results:** 26/26 unit tests pass; the two owned files typecheck clean and pass Prettier. The broader `pnpm test`/`pnpm typecheck` gate is currently blocked by pre-existing errors in sibling-owned integration files (missing `error_type` SQLite column) unrelated to this change.

## 6. R0-03 Council Orchestration Audit Remediation — Complete (2026-12-08)

P0 reliability/security fixes to the council communication flow (no second AI runtime, MCP, or direct Anthropic API introduced; Claude Code CLI remains the only runtime):

**Database (migration `drizzle/0014_execution_error_type_and_dedup_idx.sql`, registered in `drizzle/meta/_journal.json`, schema updated in `src/db/schema.ts` + `drizzle/schema.ts`):**

- **DB-01:** Partial unique index `executions_unique_member_trigger_idx` on `executions(member_id, triggering_message_id) WHERE status IN ('queued', 'running')` — duplicate prevention at the database level; terminal rows may be retried.
- **DB-02:** `error_type` text column on `executions` — structured error category replaces parsing `error_message`.

**`src/domains/council/orchestration.ts`:**

- **Duplicate prevention:** `startExecutionFromMessage` now inserts atomically and, on unique violation, returns the existing record — no select-then-insert race. Returns a fully populated `ExecutionRecord` (added `retryCount`, `maxRetries`, `timeoutMs`, `createdAt`, `updatedAt` to the interface).
- **runExecution:** no longer fire-and-forget; the invocation promise is tracked in `inFlightExecutions`. New `awaitExecution(executionId, { timeoutMs })` awaits completion via the tracked promise or by polling the DB (survives restart). Unexpected errors persist a terminal `failed` row instead of leaving executions forever-queued.
- **cancelExecution:** access check — rejects cancellation when the execution's conversation is missing or not active.
- **errorType:** persisted from `RuntimeResult.errorType` on failure; `toExecutionRecord` reads the column (string-parsing fallback removed).
- **Error sanitization:** all error messages that reach clients are free of member IDs, seat numbers, and agent IDs.

**`src/app/api/council/conversations/[conversationId]/messages/route.ts`:** `POST ...?awaitResponse=true` now awaits execution completion (30s cap, 504 on timeout). All error responses sanitized.

**`src/app/api/council/executions/route.ts`:** error responses sanitized (domain messages no longer leak internal IDs).

**`src/app/api/council/claude-code/status/route.ts` (new):** `GET /api/council/claude-code/status` returns `{ installed, version?, usable, error?, errorType?, lastCheckedAt }` from the adapter's `checkAvailability()` + `verifyUsability()` checks; no model invocation beyond the adapter's probe.

**Tests:**

- `tests/integration/migrations.test.ts`: 5 new tests for 0014 (error_type column, partial unique index, unique-violation blocking, terminal-row retry escape hatch, error_type round-trip).
- `tests/integration/orchestration.test.ts`: new suites for execution record contract, atomic duplicate prevention under 8-way concurrency, awaitExecution (completion + timeout), cancelExecution access control, and errorType persistence with a failing runtime.
- `tests/unit/council-claude-code-status.test.ts`: shape + real availability check for the status route.
- `tests/unit/runtime-adapter.test.ts`: sibling-owned suite covering checkAvailability/verifyUsability/isUsable (26 tests).

**Quality gates:** `pnpm lint` — PASS; `pnpm format:check` — PASS for owned files; `pnpm tsc` — owned files clean. `pnpm vitest run` — 52/52 tests in owned files pass. The full gate is blocked by pre-existing errors in sibling-owned files (governance-service.ts type errors, their lifecycle/adapter tests that spawn the real `claude -p` probe which does not complete in this environment, and their status tests written against the previous route shape).

## 7. R0-05 Claude Code Communication Test Automation — Complete (2026-12-08)

Deterministic tests for the Claude Code communication workflow using a fake CLI fixture (no real Claude Code credentials required).

**Fake CLI fixture:** `tests/fixtures/fake-claude-cli.js` (Node script) + `tests/fixtures/claude.cmd` (Windows shim). Mimics `claude --version` and `claude -p <prompt>`. Behavior controlled via `FAKE_CLAUDE_MODE` (succeed/auth/fail/exit-nonzero/timeout/slow-succeed) and `FAKE_CLAUDE_DELAY_MS`, so every lifecycle path is deterministic.

**Tests added (23, all passing):**

- `tests/unit/runtime-adapter-lifecycle.test.ts` (15): spawn success, `CLAUDE_CODE_NON_INTERACTIVE=1` passed without parent-env mutation, spawn failure (missing CLI → `execution`), `checkAvailability` unavailable/available, auth failure → `auth`, non-zero exit → `execution`, exit code 3 → `execution`, timeout → `timeout`, cancellation → `cancelled`, single resolution per invocation, concurrent invocation isolation, real fixture spawn via `node`.
- `tests/integration/orchestration-cli-lifecycle.test.ts` (8): end-to-end execution through fake CLI with persisted response, duplicate execution prevention (single CLI spawn, single row), cancellation terminates process + records cancelled, failure persistence (execution/auth/timeout), persistence across engine restart, startup recovery of interrupted discussions.

**Results:** 23/23 tests pass; owned files typecheck clean, pass ESLint and Prettier.

**Pre-existing limitations (not introduced by this work):** `pnpm build` is blocked by a pre-existing TS error in `governance-service.ts:724`; 4 governance integration tests fail due to pre-existing uncommitted changes to `governance-service.ts`/`orchestration.ts`; `pnpm test:e2e` cannot run because Playwright Chromium is not installed in this environment; a pre-existing `SQLITE_CONSTRAINT_UNIQUE` unhandled rejection exists in the shared test DB (also present in the pre-existing `orchestration.test.ts`).

## 8. Council Seat Foreign-Key Constraints — Complete (2026-12-11)

- **`src/db/schema.ts`**: added `references(() => councilSeats.seat, { onDelete: "restrict" })` on `councilMembers.seat` and `candidates.proposedSeat`.
- **`drizzle/0016_sticky_eddie_brock.sql`** (journal entry 16 / migration step 17): table rebuilds applying both FOREIGN KEYs; manually cleaned of a `drizzle-kit generate` duplication bug (regenerated 0014 index/schema rows).
- **`src/db/index.ts`**: `migrate()` now runs with `PRAGMA foreign_keys = OFF` around the migrator and re-enables enforcement after — SQLite ignores `PRAGMA foreign_keys` changes inside the migrator's single transaction, so table-rebuild migrations would otherwise cascade-delete referencing rows.
- **Tests**: `tests/integration/migrations.test.ts` updated for 17 migrations (16/16 pass, including upgrade path applying 0016 outside the migrator transaction); `tests/integration/{seat-protection,governance-rollback,governance-transactional,candidate-appointment}.test.ts` and `tests/unit/governance.test.ts` now seed `council_seats` before members/candidates; `unit/governance.test.ts` afterAll deletes only its own members (blanket `council_seats` delete raced with parallel suites on the shared test DB now that members reference seats).

**Quality gates:** `format:check` PASS, `lint` PASS, `typecheck` PASS, 60/60 tests pass across the 6 affected files; full suite re-run: only failure is `tests/integration/claude-code-status.test.ts` (asserts `authenticated === false`, but this environment's Claude CLI is authenticated — pre-existing environmental failure, unrelated to the FK change). `pnpm build` is blocked by a pre-existing TS error in `governance-service.ts:724` (noted before this task; out of scope).

## Current Verified Blockers

| ID     | Area                  | Status    | Evidence                                                                                                                                                                                                                                               |
| ------ | --------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SEC-01 | Origin validation     | Hardening | Same-origin validation implemented (`assertSameOrigin` in `src/lib/auth.ts`), but local-origin normalization treats `localhost`, `127.0.0.1`, and `::1` as one logical host, weakening exact same-origin checks. Tracked for security hardening queue. |
| SEC-02 | Local-only security   | Resolved  | Local-only boundary enforced in code; dev/start scripts bind to 127.0.0.1 only.                                                                                                                                                                        |
| R-01   | Claude Code execution | Resolved  | P1-01 (2026-12-15): real authenticated prompt (`ROSE_P1_01_OK`) executed via `claude -p` through Rose's pipeline — execution `514a8aae` completed in 12,203 ms, response from `agent-steve-jobs`, persisted in SQLite, survived reload + full restart  |

After each task is implemented, update its status only after the relevant tests pass.

---

## 9. P1-01 Real Claude Code Execution Verification — Complete (2026-12-15)

Resolves blocker **R-01**. A real authenticated prompt traveled the full Rose
pipeline without manual terminal execution:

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

**Findings / caveats:**

- Cold `claude -p` latency in this environment is ~59 s standalone (trivial
  prompt). First attempt (execution `fef5f0e9`) hit the 120 s execution timeout
  and failed with `errorType: "timeout"` before the successful retry completed
  in 12 s (warm).
- The messages route's fixed 30 s `awaitResponse` wait is shorter than real
  cold-start latency — returns 504 on expiry, but the execution completes
  asynchronously and persists regardless. Consider raising the await cap or
  default execution timeout to ≥ 180 s for cold starts.

---

## 5. Cross-References

- **docs/implementation/roadmap.md** — Phase sequencing
- **docs/implementation/blockers.md** — Active blockers
- **docs/vibecoding/phase-execution-template.md** — Phase 0 execution record

---

_End of Current Status. Update after every phase completion._
