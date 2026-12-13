# Rose V1 — Claude Code Connectivity

**Board:** Rose V1 — Claude Code Connectivity  
**Milestone:** MILESTONE: Claude Code Connectivity — V1 Acceptance  
**Columns:** Backlog → Ready → In Progress → Review → Blocked → Done  
**Created:** 2026-12-08  
**Owner:** Hermes (Lead Principal Engineer)

---

## PHASE 0 — Repository and Connectivity Audit

| Task ID | Title                            | Priority | Assigned   | Status                                       | Depends On | Acceptance Criteria                                                                      | Files                                                                                          |
| ------- | -------------------------------- | -------- | ---------- | -------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| R0-01   | Repository baseline              | P0       | Hermes     | Implemented                                  | —          | Branch, HEAD, working tree, project structure, deps, quality gates recorded              | All                                                                                            |
| R0-02   | Runtime audit                    | P0       | Subagent A | Implemented; automated verification required | R0-01      | All runtime code paths identified with file/line refs; existing vs missing distinguished | `src/domains/council/runtime/claude-code-adapter.ts`, `src/domains/council/runtime/index.ts`   |
| R0-03   | API and persistence audit        | P0       | Subagent B | Implemented; automated tests passing         | R0-01      | Full API→execution→DB workflow traced with file/line refs                                | `src/app/api/council/**`, `src/domains/council/orchestration.ts`, `src/db/`                    |
| R0-04   | Frontend audit                   | P0       | Subagent C | Implemented; live verification incomplete    | R0-01      | Conversation UI and connection-status UX traced with file/line refs                      | `src/app/conversations/**`, `src/hooks/useConversation.ts`, `src/components/organisms/AppBar/` |
| R0-05   | Test coverage audit              | P0       | Subagent D | Automated Verified                           | R0-01      | Missing tests identified; complete acceptance test matrix proposed                       | `tests/**`                                                                                     |
| R0-06   | Architecture and security review | P0       | Subagent E | Implemented                                  | R0-01      | Trust boundaries, process injection risks, auth assumptions reviewed                     | All execution-related files                                                                    |

**Phase 0 exit criteria:** All code paths identified, existing vs missing distinguished, findings with exact file/line refs, file ownership agreed, no implementation without integration plan.

---

## PHASE 1 — Reliable Claude Code Runtime

| Task ID | Title                                     | Priority | Assigned   | Status                                    | Depends On                 | Acceptance Criteria                                                                                                    | Files                                                                 |
| ------- | ----------------------------------------- | -------- | ---------- | ----------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| R1-01   | CLI discovery                             | P0       | Subagent A | Implemented                               | R0-02                      | CLI detection, path resolution, version detection, configurable path, missing-executable errors                        | `src/domains/council/runtime/claude-code-adapter.ts`                  |
| R1-02   | Authentication and usability verification | P0       | Subagent A | Implemented; live verification incomplete | R0-02                      | Auth != version check; conclusive usability verification; distinct failure categories                                  | `src/domains/council/runtime/claude-code-adapter.ts`                  |
| R1-03   | Process lifecycle reliability             | P0       | Subagent A | Automated Verified                        | R0-02                      | Spawn failure, abort, timeout, non-zero exit, stdout/stderr, termination, duplicate completion, child cleanup          | `src/domains/council/runtime/claude-code-adapter.ts`                  |
| R1-04   | Runtime test coverage                     | P0       | Subagent D | Automated Verified                        | R0-05, R1-01, R1-02, R1-03 | Deterministic tests with fake CLI; spawn failure, auth failure, missing CLI, non-zero exit, timeout, cancel, duplicate | `tests/unit/runtime-*.test.ts`, `tests/integration/runtime-*.test.ts` |

---

## PHASE 2 — Backend Communication Flow

| Task ID | Title                      | Priority | Assigned   | Status                                  | Depends On   | Acceptance Criteria                                                                            | Files                                                                                                          |
| ------- | -------------------------- | -------- | ---------- | --------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| R2-01   | End-to-end request path    | P0       | Subagent B | Implemented; real CLI flow not verified | R0-03, R1-03 | User message → API → persisted → execution → runtime → result → persisted → UI                 | `src/app/api/council/conversations/[conversationId]/messages/route.ts`, `src/domains/council/orchestration.ts` |
| R2-02   | Execution state management | P0       | Subagent B | Automated Verified                      | R0-03, R1-03 | Queued→Running→Completed/Failed/Cancelled; no impossible transitions; duplicate prevention     | `src/domains/council/orchestration.ts`, `src/db/schema.ts`                                                     |
| R2-03   | Persistence and recovery   | P0       | Subagent B | Automated Verified                      | R0-03        | Messages, responses, execution records persist; survive restart; incomplete executions handled | `src/db/`, `src/domains/council/orchestration.ts`                                                              |
| R2-04   | Cancellation API           | P0       | Subagent B | Automated Verified                      | R0-03, R1-03 | Cancel identifies execution, reaches process controller, terminates child, persists outcome    | `src/app/api/council/executions/route.ts`, `src/domains/council/orchestration.ts`                              |

---

## PHASE 3 — Frontend Connection and Conversation UX

| Task ID | Title                  | Priority | Assigned   | Status                                    | Depends On                 | Acceptance Criteria                                                                                    | Files                                                      |
| ------- | ---------------------- | -------- | ---------- | ----------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| R3-01   | Connection status      | P0       | Subagent C | Implemented; E2E verification required    | R0-04, R1-02               | Distinguishes not checked/checking/connected/not installed/auth required/unavailable/config error      | `src/components/`, `src/app/`                              |
| R3-02   | Connection diagnostics | P1       | Subagent C | Implemented; live verification incomplete | R0-04, R1-02               | Status, version, diagnostic result, error explanation, last check, rerun control                       | `src/app/`                                                 |
| R3-03   | Conversation workflow  | P0       | Subagent C | Implemented; real CLI flow not verified   | R0-04, R2-01               | Create/open conversation, send, see progress, receive real output, see errors, cancel, reload persists | `src/app/conversations/**`, `src/hooks/useConversation.ts` |
| R3-04   | Frontend tests         | P0       | Subagent D | Automated Verified                        | R0-05, R3-01, R3-02, R3-03 | Connection status + conversation interaction tests incl. failure and cancellation                      | `tests/unit/frontend-*.test.ts`, `tests/e2e/`              |

---

## PHASE 4 — Integration and End-to-End Verification

| Task ID | Title                                    | Priority | Assigned   | Status                                    | Depends On          | Acceptance Criteria                                          | Files                             |
| ------- | ---------------------------------------- | -------- | ---------- | ----------------------------------------- | ------------------- | ------------------------------------------------------------ | --------------------------------- |
| R4-01   | Integrate runtime, backend, and frontend | P0       | Hermes     | Implemented; live verification incomplete | R1-01…R3-03         | Real flow uses Claude Code adapter, no mock fallback         | All changed files                 |
| R4-02   | Full automated acceptance suite          | P0       | Subagent D | Automated Verified                        | R1-04, R3-04, R4-01 | E2E tests with controlled CLI fixture covering all scenarios | `tests/e2e/claude-code-*.spec.ts` |
| R4-03   | Independent code review                  | P0       | Subagent E | In Progress                               | R4-01, R4-02        | All release-blocking issues identified and resolved          | All changed files                 |
| R4-04   | Live CLI verification                    | P0       | Hermes     | Blocked / Not Verified                    | R4-01               | Live execution evidence or NOT VERIFIED report               | Environment + evidence            |

---

## PHASE 5 — Final Quality Gates and Release

| Task ID | Title              | Priority | Assigned   | Status             | Depends On | Acceptance Criteria                                                                                    | Files             |
| ------- | ------------------ | -------- | ---------- | ------------------ | ---------- | ------------------------------------------------------------------------------------------------------ | ----------------- |
| R5-01   | Quality gates      | P0       | Hermes     | Automated Verified | R4-03      | format:check, lint, typecheck, test, test:e2e, build all pass                                          | —                 |
| R5-02   | Final branch audit | P0       | Subagent E | Pending            | R5-01      | Runtime correctness, API contract, DB integrity, process security, UI state, test quality, deps, scope | All changed files |
| R5-03   | Commit and push    | P0       | Hermes     | Pending            | R5-02      | Final diff reviewed, no secrets, committed, pushed, CI verified                                        | Git               |

---

## File Ownership

| File/Module                                                            | Owner                            |
| ---------------------------------------------------------------------- | -------------------------------- |
| `src/domains/council/runtime/claude-code-adapter.ts`                   | Subagent A                       |
| `src/domains/council/runtime/index.ts`                                 | Subagent A                       |
| `src/domains/council/orchestration.ts`                                 | Subagent B (integration: Hermes) |
| `src/app/api/council/conversations/[conversationId]/messages/route.ts` | Subagent B                       |
| `src/app/api/council/executions/route.ts`                              | Subagent B                       |
| `src/app/api/council/discussions/route.ts`                             | Subagent B                       |
| `src/app/api/council/conversations/route.ts`                           | Subagent B                       |
| `src/app/conversations/page.tsx`                                       | Subagent C                       |
| `src/app/conversations/[id]/page.tsx`                                  | Subagent C                       |
| `src/hooks/useConversation.ts`                                         | Subagent C                       |
| `src/components/organisms/AppBar/AppBar.tsx`                           | Subagent C                       |
| `src/db/schema.ts`                                                     | Subagent B                       |
| `src/db/index.ts`                                                      | Subagent B                       |
| `tests/**`                                                             | Subagent D                       |
| All files (final review)                                               | Subagent E                       |

---

## Notes

- No implementation begins without Phase 0 exit criteria met.
- Subagents must report evidence, not unsupported completion claims.
- Hermes reviews every subagent deliverable before integration.
- Live CLI verification may be NOT VERIFIED if no authenticated Claude Code installation is available.
- Claude Code at `/c/users/l/.local/bin/claude` v2.1.336 is installed but `claude -p` times out — authentication status unknown.
