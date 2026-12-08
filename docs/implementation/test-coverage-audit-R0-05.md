# Rose — Phase 0 Test Coverage Audit (R0-05)

**Milestone:** Claude Code Connectivity (V1)
**Status:** Findings report — no completion claims made
**Date:** 2026-12-08
**Repository:** D:\Project\Rose

---

## 1. Executive Summary

The Rose V1 Claude Code Connectivity milestone has a `ClaudeCodeRuntimeAdapter` that spawns the `claude` CLI subprocess with abort signaling, timeouts, exit-code classification, and prompt building. Existing tests cover construction, prompt building, output extraction, and error classification only. **No tests exist for process lifecycle (spawn failure, timeout, cancellation, availability check) at any layer.** There is no fake CLI executable fixture for deterministic process-level testing. E2E has no conversation workflow or Claude Code connectivity tests.

**Total existing tests:** 65 unit/integration (per current-status.md) + 22 E2E (observed across app.spec.ts, app-shell.spec.ts, council.spec.ts). Runtime-adapter unit tests: 9 `it()` blocks. Orchestration integration tests: 9 `it()` blocks (all using FakeRuntime, never the real adapter).

---

## 2. Missing Test Categories

### 2.1 Unit — ClaudeCodeRuntimeAdapter process lifecycle (tests/unit/runtime-adapter.test.ts)

| #   | Missing Test                                                                                    | Why It Matters                                              | Covered Today?                     |
| --- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------- |
| U1  | `checkAvailability()` success — `claude --version` exits 0, version parsed                      | Verifies the runtime can be detected before invoking        | ❌ No                              |
| U2  | `checkAvailability()` — `claude` not installed (spawn `error` ENOENT) → `available: false`      | Principal may not have Claude Code on PATH                  | ❌ No                              |
| U3  | `checkAvailability()` — `claude` exits non-zero → `available: false` with error                 | CLI present but broken/unauthenticated                      | ❌ No                              |
| U4  | `invoke()` success — subprocess spawns, writes stdout, resolves with output                     | Happy path of the core connection                           | ❌ No                              |
| U5  | `invoke()` timeout — process killed after `timeoutMs`, `errorType: "timeout"`                   | Hard requirement for non-hanging council turns              | ❌ No                              |
| U6  | `invoke()` cancellation — `abortSignal` fires, `proc.kill("SIGTERM")`, `errorType: "cancelled"` | Cancel button in UI must actually kill the child            | ❌ No                              |
| U7  | `invoke()` spawn failure — `claude` missing at spawn (`error` event) → `errorType: "execution"` | Distinguish "not installed" from "ran and failed"           | ❌ No                              |
| U8  | `invoke()` non-zero exit — stderr mapped through `classifyError()` to correct `errorType`       | End-to-end error classification through the real spawn path | ❌ No                              |
| U9  | `classifyError()` — stderr contains "timeout" → `"timeout"`                                     | Missing classification branch                               | ❌ No                              |
| U10 | `extractOutput()` edge cases — empty stdout, whitespace-only, single line                       | Robustness of output parsing                                | ❌ No                              |
| U11 | `buildPrompt()` — division head suffix, system messages, all identity fields                    | Complete prompt coverage beyond identity/history            | ❌ Partial (identity/history only) |

### 2.2 Integration — Orchestration with real/runtime-adapter failure modes (tests/integration/orchestration.test.ts)

All existing orchestration tests use `FakeRuntime` (deterministic, never spawns a process). None exercise the real `ClaudeCodeRuntimeAdapter` or its failure modes.

| #   | Missing Test                                                                                   | Why It Matters                                 | Covered Today? |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------- |
| I1  | Missing CLI — real adapter, `claude` not found → execution `failed`, errorType `"unavailable"` | Degraded behavior when Claude Code absent      | ❌ No          |
| I2  | Auth failure — real adapter, auth error → execution `failed`, errorType `"auth"`               | Surfaces auth problems to the user             | ❌ No          |
| I3  | Permission error — real adapter, permission denied → errorType `"permission"`                  | File/CLI permission problems visible           | ❌ No          |
| I4  | Process timeout — real adapter, timeout kills process → errorType `"timeout"`                  | Long-running invocations don't hang the engine | ❌ No          |
| I5  | Spawn failure — ENOENT at spawn level → errorType `"execution"`                                | Low-level spawn errors don't crash the engine  | ❌ No          |
| I6  | Cancellation at process level — abort kills child, execution marked `cancelled`                | UI cancel actually stops the subprocess        | ❌ No          |
| I7  | Duplicate submission — already covered (startExecutionFromMessage dedup)                       | —                                              | ✅ Yes         |

### 2.3 E2E — Conversation workflow and Claude Code connectivity (tests/e2e/)

| #   | Missing Test                                                                                             | Why It Matters                                      | Covered Today? |
| --- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------- |
| E1  | Conversation workflow — create direct conversation, send message, receive council member response via UI | Core user value: talking to the Council             | ❌ No          |
| E2  | Claude Code connectivity — AppBar/health reports runtime availability                                    | Principal needs to know if Claude Code is reachable | ❌ No          |
| E3  | Direct message to council member via UI — end-to-end from input to persisted response                    | Full stack: API → engine → runtime → DB             | ❌ No          |

### 2.4 Missing fixture

| #   | Missing Artifact                                           | Why It Matters                                                                                    |
| --- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| F1  | Fake CLI executable fixture (`tests/fixtures/fake-cli.js`) | Enables deterministic process-level tests without requiring real `claude` installed/authenticated |

---

## 3. Complete Acceptance Test Matrix — Claude Code Connection Workflow

| ID  | Layer       | Category              | Test Name                                             | Proposed File                           | Status  | Deterministic?        | Real `claude` Required? |
| --- | ----------- | --------------------- | ----------------------------------------------------- | --------------------------------------- | ------- | --------------------- | ----------------------- |
| U1  | Unit        | Availability          | checkAvailability success (version parsed)            | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U2  | Unit        | Availability          | checkAvailability ENOENT → unavailable                | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U3  | Unit        | Availability          | checkAvailability non-zero exit → unavailable         | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U4  | Unit        | Invoke                | invoke success → output returned                      | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U5  | Unit        | Invoke                | invoke timeout → errorType "timeout"                  | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U6  | Unit        | Invoke                | invoke cancellation → errorType "cancelled"           | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U7  | Unit        | Invoke                | invoke spawn failure → errorType "execution"          | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U8  | Unit        | Invoke                | invoke non-zero exit → classified errorType           | tests/unit/runtime-adapter.test.ts      | Missing | Yes (via fixture)     | No                      |
| U9  | Unit        | Classification        | classifyError "timeout" → "timeout"                   | tests/unit/runtime-adapter.test.ts      | Missing | Yes                   | No                      |
| U10 | Unit        | Extraction            | extractOutput edge cases (empty/whitespace/single)    | tests/unit/runtime-adapter.test.ts      | Missing | Yes                   | No                      |
| U11 | Unit        | Prompt                | buildPrompt division head + system messages           | tests/unit/runtime-adapter.test.ts      | Missing | Yes                   | No                      |
| I1  | Integration | Failure mode          | Missing CLI → execution failed "unavailable"          | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| I2  | Integration | Failure mode          | Auth failure → execution failed "auth"                | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| I3  | Integration | Failure mode          | Permission error → execution failed "permission"      | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| I4  | Integration | Failure mode          | Process timeout → execution failed "timeout"          | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| I5  | Integration | Failure mode          | Spawn failure ENOENT → execution failed "execution"   | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| I6  | Integration | Failure mode          | Cancellation at process level → "cancelled"           | tests/integration/orchestration.test.ts | Missing | Yes (via fixture)     | No                      |
| E1  | E2E         | Conversation workflow | Create conversation → send message → receive response | tests/e2e/conversation.spec.ts          | Missing | No (needs dev server) | Yes*                    |
| E2  | E2E         | Connectivity          | AppBar/health reports Claude Code availability        | tests/e2e/council.spec.ts (add)         | Missing | No                    | Yes*                    |
| E3  | E2E         | Conversation workflow | Direct message to council member via UI               | tests/e2e/conversation.spec.ts          | Missing | No                    | Yes*                    |

\* E2E tests require a real or stubbed `claude` CLI; the fake CLI fixture can be used in CI by pointing the adapter at it via the `CLAUDE_CODE_PATH` env override.

---

## 4. Proposed Test File Paths

Following `docs/vibecoding/coding-standards.md` §8 (test file organization):

| File                                               | Layer       | Contents                                                 |
| -------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `tests/unit/runtime-adapter.test.ts` (extend)      | Unit        | Add U1–U11 to existing runtime-adapter test file         |
| `tests/integration/orchestration.test.ts` (extend) | Integration | Add I1–I6 using real adapter + fake CLI fixture          |
| `tests/e2e/conversation.spec.ts` (new)             | E2E         | Conversation workflow: create, message, respond (E1, E3) |
| `tests/e2e/council.spec.ts` (extend)               | E2E         | Add Claude Code connectivity check (E2)                  |
| `tests/fixtures/fake-cli.js` (new)                 | Fixture     | Deterministic fake `claude` executable                   |

---

## 5. Fake CLI Fixture Design (`tests/fixtures/fake-cli.js`)

A Node.js script that acts as a drop-in replacement for the `claude` CLI, controlled via environment variables so unit/integration tests can simulate every process outcome deterministically.

### 5.1 Interface (drop-in compatible with `ClaudeCodeRuntimeAdapter`)

The adapter spawns `claude` with:

- `claude --version` (availability check)
- `claude -p <prompt>` (invoke)

The fake CLI must honor both argument patterns and write to stdout/stderr, then exit with a controlled code.

### 5.2 Behavior control via environment variables

| Env Var                 | Values                                                                                       | Effect                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `FAKE_CLAUDE_MODE`      | `success` (default), `auth`, `permission`, `timeout`, `not_found`, `spawn_error`, `non_zero` | Determines the simulated outcome                                             |
| `FAKE_CLAUDE_VERSION`   | string (e.g. `1.0.0`)                                                                        | Output for `--version`                                                       |
| `FAKE_CLAUDE_OUTPUT`    | string                                                                                       | Output for `-p <prompt>` in success mode                                     |
| `FAKE_CLAUDE_DELAY_MS`  | number                                                                                       | Artificial delay before exit (enables timeout tests without long real waits) |
| `FAKE_CLAUDE_EXIT_CODE` | number                                                                                       | Override exit code                                                           |

### 5.3 Mode behaviors

| Mode         | `--version` behavior                                                                     | `-p <prompt>` behavior                                                              | Exit code | stdout   | stderr                       |
| ------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------- | -------- | ---------------------------- |
| `success`    | prints version, exits 0                                                                  | prints `FAKE_CLAUDE_OUTPUT` (or echo of prompt), exits 0                            | 0         | response | (empty)                      |
| `auth`       | —                                                                                        | exits 1, stderr contains "authentication failed"                                    | 1         | (empty)  | "authentication failed: ..." |
| `permission` | —                                                                                        | exits 1, stderr contains "permission denied"                                        | 1         | (empty)  | "permission denied: ..."     |
| `timeout`    | —                                                                                        | delays `FAKE_CLAUDE_DELAY_MS` (longer than adapter timeout), never exits on its own | —         | (empty)  | (empty)                      |
| `not_found`  | N/A (simulates ENOENT — the fixture itself isn't invoked; adapter's spawn `error` fires) | —                                                                                   | —         | —        | —                            |
| `non_zero`   | —                                                                                        | prints error, exits `FAKE_CLAUDE_EXIT_CODE` (default 1)                             | N         | (empty)  | "Execution failed"           |

### 5.4 Usage in tests

**Unit tests** (construct adapter pointing at fixture):

```ts
const adapter = new ClaudeCodeRuntimeAdapter(
  require("path").join(process.cwd(), "tests/fixtures/fake-cli.js"),
  1000,
);
process.env.FAKE_CLAUDE_MODE = "timeout"; // per-test override
```

**Integration tests** (orchestration engine with real adapter + fixture):

```ts
const adapter = new ClaudeCodeRuntimeAdapter(fakeCliPath, 1000);
const engine = new CouncilOrchestrationEngine({ defaultTimeoutMs: 1000 }, adapter);
process.env.FAKE_CLAUDE_MODE = "auth";
```

**ENOENT / "not found"** does not use the fixture at all — pass a nonexistent path to the adapter constructor so Node's `spawn` emits an `error` event.

### 5.5 Determinism guarantees

- No network, no Anthropic API, no real Claude Code installation required
- Every mode produces a fixed stdout/stderr/exit-code combination
- Timeout mode uses a short configurable delay so tests complete in milliseconds
- Suitable for CI (no secrets, no credentials, no external services)

---

## 6. Proposed Test Commands

```bash
# Unit tests only (runtime adapter + all unit tests)
pnpm test:unit

# Integration tests only
pnpm exec vitest run tests/integration/

# New conversation E2E test file
pnpm exec playwright test tests/e2e/conversation.spec.ts

# Full quality gate (per CLAUDE.md)
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build
```

---

## 7. Gaps Summary by Layer

| Layer                       | Existing Tests                                              | Missing Categories                                                                           | Priority                                             |
| --------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Unit (runtime adapter)      | 9 (construction, prompt, extract, classify)                 | 11 (availability, invoke lifecycle, classify-timeout, extract edge cases, prompt edge cases) | High — core connection has no lifecycle coverage     |
| Integration (orchestration) | 9 (all FakeRuntime, no real process)                        | 6 (missing CLI, auth, permission, timeout, spawn failure, cancellation)                      | High — no failure-mode coverage at integration layer |
| E2E                         | 22 (app shell, app loads, council chamber, founder seating) | 3 (conversation workflow, connectivity status, direct message)                               | Medium — requires real or faked `claude`             |
| Fixture                     | None                                                        | 1 (fake CLI executable)                                                                      | High — blocks deterministic process-level testing    |

---

## 8. Recommendation

1. **Create `tests/fixtures/fake-cli.js`** first — it unblocks all deterministic process-level tests.
2. **Extend `tests/unit/runtime-adapter.test.ts`** with U1–U11 using the fixture.
3. **Extend `tests/integration/orchestration.test.ts`** with I1–I6 using the real adapter + fixture.
4. **Create `tests/e2e/conversation.spec.ts`** (E1, E3) and add connectivity check to `council.spec.ts` (E2).
5. Update `docs/implementation/current-status.md` and the phase execution template when tests are implemented.

No test changes have been implemented yet — this is a findings report only.
