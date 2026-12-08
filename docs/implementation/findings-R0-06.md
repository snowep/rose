# Phase 0 Architecture & Security Review — R0-06

Rose V1 Claude Code Connectivity milestone: execution and trust boundaries.

**Scope:** unsafe process invocation, command injection, sensitive environment leakage, exposed CLI output, unhandled process lifecycle conditions.
**Files reviewed:**

- `src/domains/council/runtime/claude-code-adapter.ts`
- `src/domains/council/orchestration.ts`
- `src/app/api/council/conversations/[conversationId]/messages/route.ts`
- `src/app/api/council/executions/route.ts`
- `src/db/schema.ts`

**Confirming fact from review:** there is no authentication/authorization middleware under `src/` (search for `middleware` returned zero files; no `session`/`authorize`/`getSession` usage in the council API routes). All council API routes trust the client-supplied `senderId`/`senderType`/`executionId`.

---

## Rating key

| Severity | Meaning                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **P0**   | Exploitable in default configuration; direct confidentiality/integrity impact (env leakage, impersonation, mass data exposure). |
| **P1**   | High likelihood of availability or data-integrity incident; no authZ on mutation; process lifecycle hazards.                    |
| **P2**   | Hardening / validation gaps; exploitable only with additional conditions or as an amplifier of other findings.                  |

---

## P0 — Critical

### P0-1 — Full `process.env` leaked into the Claude Code child process

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:99`
`env: { ...process.env, CLAUDE_CODE_NON_INTERACTIVE: "1" }` copies every environment variable of the Next.js server process (API keys, database credentials, signing secrets, upstream tokens) into the spawned `claude` process. The child is an external LLM CLI that processes untrusted conversation content — a classic exfiltration path.

**Required fix:** Replace the spread with a minimal, allowlisted environment (e.g. `PATH`, `HOME` only if config is needed), explicitly set `CLAUDE_CODE_NON_INTERACTIVE: "1"`, and do not inherit `process.env`. Document which vars the child requires and test `checkAvailability()`/`invoke()` with a stripped env.

**Regression risk:** The child must still resolve the `claude` binary on `PATH` and may need `HOME` for CLI config/auth state. Behavior change is confined to `ClaudeCodeRuntimeAdapter`; all call sites use the shared `claudeCodeRuntime` singleton.

---

### P0-2 — No authentication; sender identity is self-declared from the request body

**Location:** `src/app/api/council/conversations/[conversationId]/messages/route.ts:36-42, 62`; `src/domains/council/orchestration.ts:329-343`
`POST` reads `senderId`/`senderType` directly from the JSON body and only checks participation via `assertSenderIsParticipant` (DB-level authorization). There is no authentication layer at all (no middleware found under `src/`), so any caller who knows a `conversationId` and a participant `actorId` can post as that participant and trigger that member's Claude execution (route.ts:80-96).

**Required fix:** Add request authentication (e.g. NextAuth/custom session middleware) before council API handlers bind `senderId` to the authenticated principal, and reject any `senderId` that does not equal the authenticated actor. Apply the same authN to the executions routes.

**Regression risk:** All existing callers of `POST /api/council/conversations/[id]/messages` must send credentials; client-facing contracts change. Participation logic itself (`orchestration.ts:329`) is unchanged.

---

### P0-3 — Unscoped execution listing exposes all execution records, including error content

**Location:** `src/app/api/council/executions/route.ts:4-16`; `src/db/schema.ts:155`
`GET /api/council/executions` with no `conversationId` calls `getAllExecutions(100)` (orchestration.ts:957-965), returning every execution row across all conversations with no authorization. `executions.error_message` (schema.ts:155) holds raw stderr surfaced by the runtime (adapter.ts:156), which can contain file paths, keys, or auth details — now readable by any API caller and persisted at rest.

**Required fix:** Require `conversationId` on the list endpoint (or enforce conversation-scoped authZ), and do not return `errorMessage` in list responses; return it only on the single-execution path after confirming the caller's standing. Consider redacting error text at rest.

**Regression risk:** Callers relying on the unscoped `GET` break; `getAllExecutions` remains usable internally for admin paths.

---

## P1 — High

### P1-1 — SIGTERM-only kill with no SIGKILL fallback

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:104, 110, 129`
Timeout, abort, and pre-abort paths all call `proc.kill("SIGTERM")` only. If the `claude` child ignores or survives `SIGTERM`, it becomes an orphaned process that keeps running (holding the timeout budget, file handles, and potentially the model session) with no server-side path to kill it. `cancelControllers.delete()` in `runExecution`'s `finally` (orchestration.ts:1225) then drops the only reference to the abort signal while the process may still be alive.

**Required fix:** Implement staged termination: `SIGTERM`, wait a short grace period (e.g. 5s), then `SIGKILL`/`taskkill -F` (note: Windows signal semantics differ — verify `proc.kill("SIGKILL")` behavior on the target OS and use `tree-kill`/process-tree termination if needed). Track the child PID so orphaned processes from a previous process lifetime can be reaped on startup.

**Regression risk:** Tests that mock `ChildProcess` close timing must account for the extra kill step; Windows CI may need a distinct kill path.

---

### P1-2 — Raw Claude stderr surfaced to API clients and persisted in `error_message`

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:156`; `src/domains/council/orchestration.ts:1201-1219`; `src/db/schema.ts:155`
`invoke()` returns `error: stderr || ...` verbatim; `runExecution` stores `[Execution failed: ${errorType}] ${result.error}` into `executions.error_message` (1207) and writes a matching system message (1216). Unfiltered CLI output can leak absolute paths, credential hints, or proxy details to clients and to the DB.

**Required fix:** Sanitize/strip stderr before it leaves the runtime (truncate, remove file paths/secrets, keep only classified `errorType`). Persist the classification, not raw text; return a safe user-facing message. Keep raw stderr in server-side logs only, if at all.

**Regression risk:** Error message formats consumed by frontend/tests change; `extractErrorType` regex (orchestration.ts:983-987) must still match persisted prefixes.

---

### P1-3 — In-memory cancel/dispatch guards are lost on restart; abort/close race

**Location:** `src/domains/council/orchestration.ts:83-84, 912-933, 1076-1079, 1223-1225`; `src/domains/council/runtime/claude-code-adapter.ts:96, 128-140`
`runningExecutions` and `cancelControllers` exist only in process memory. After a restart, `cancelExecution` is a no-op (controller gone) even though the DB row is marked `cancelled` (930-933), and double-dispatch protection is void until the next spawn. In the adapter, `aborted` is set by the abort listener but the timeout path resolves without setting it (128-135), so `close` can attempt a second resolution (Promise swallows it, but the ordering is fragile); `proc.kill` on an already-dead process inside the abort listener can raise `ESRCH` uncaught (104, 110).

**Required fix:** Make DB `status` (`queued`/`running`/`cancelled`) the source of truth for cancel intent; persist child PIDs so startup recovery can reap orphans (resumeInterruptedDiscussions at orchestration.ts:666 only marks DB rows failed). Guard resolution with a single `settled` flag in the adapter and wrap `proc.kill` in try/catch.

**Regression risk:** Startup recovery now touches process state beyond SQLite; PID persistence (file or table) is new surface area.

---

### P1-4 — No rate limiting or concurrency enforcement on execution dispatch

**Location:** `src/domains/council/orchestration.ts:788-882` (`startExecutionFromMessage`), `src/app/api/council/conversations/[conversationId]/messages/route.ts:80-96`, `src/app/api/council/executions/route.ts:18-38`; `src/domains/council/orchestration.ts:41` (`maxConcurrentExecutions: 3` configured but never enforced)
An attacker (or a tight loop) can trigger unbounded `claude` spawns — each holds up to `timeoutMs` (default 120s, adapter.ts:91). There is no per-owner, per-conversation, or global concurrency cap despite the existing `maxConcurrentExecutions` config field being unused. This is a direct denial-of-service vector against the host and the Claude CLI.

**Required fix:** Enforce `maxConcurrentExecutions` in `runExecution`/`startExecutionFromMessage` (queue beyond the cap), add per-owner rate limiting at the API routes, and validate `timeoutMs` bounds (positive, capped) in `startExecutionFromMessage`.

**Regression risk:** Throughput drops under load (intentional); clients may see queued instead of immediately-spawned executions.

---

### P1-5 — Cancel (`PUT`) has no authorization

**Location:** `src/app/api/council/executions/route.ts:40-46`; `src/domains/council/orchestration.ts:912-933`
`PUT` accepts any `executionId` and cancels it; there is no check that the caller owns the conversation or participates in it (orchestration.ts:913 only checks record existence and terminal status).

**Required fix:** Require authentication and verify the actor's standing on the execution's conversation before cancelling.

**Regression risk:** Callers must supply identity; existing unauthenticated cancel callers break.

---

## P2 — Medium

### P2-1 — Executable path accepted without validation

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:53, 97`
`claudeCodePath` is a constructor parameter (default `"claude"`) with no validation. Spawn uses array args (so the _prompt_ is not shell-injected — safe), but if the constructor ever receives caller-controlled input, arbitrary binary execution becomes possible.

**Required fix:** Validate/resolve `claudeCodePath` against an allowlist or require an absolute, server-controlled path; keep the prompt as a spawn argument (never `shell: true`).

**Regression risk:** Constructor signature/call sites change; only the shared singleton is constructed in production today.

---

### P2-2 — `checkAvailability()` does not verify authentication and has no timeout

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:58-87`
`claude --version` can exit 0 while the CLI is unauthenticated, so `available: true` is misleading (the context explicitly notes this). There is also no timeout on the spawn — a hung `claude --version` blocks the check indefinitely.

**Required fix:** Probe an auth-requiring operation (or document that availability != usability), and wrap `checkAvailability` in a bounded timeout that resolves `available: false`.

**Regression risk:** Health endpoints may flip from available to unavailable until the first real `invoke`; callers must treat availability as advisory.

---

### P2-3 — Abort/close race and fragile double-resolution handling

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:96-115, 128-140, 169-179`
The `aborted` flag is consulted in `close` (142) but never set by the timeout path (128-135); timeout and `close` can both attempt `resolve` (harmless to Promises, but logic-order dependent); the abort listener kills without trying already-terminal states.

**Required fix:** Introduce a `settled` flag so exactly one resolution path wins; set `aborted` consistently in all cancel/timeout branches; try/catch `proc.kill`.

**Regression risk:** Subtle timing tests on cancel/timeout may need updating; behavior for the happy path is unchanged.

---

### P2-4 — Execution dispatch body is unvalidated; JSON parse can throw unhandled

**Location:** `src/app/api/council/executions/route.ts:19-20, 29-30`
`await request.json()` is not wrapped in try/catch (invalid JSON → uncaught 500), and `conversationId`/`memberId`/`triggeringMessageId`/`timeoutMs` are destructured without schema validation; a negative `timeoutMs` makes `setTimeout` fire immediately (adapter.ts:128).

**Required fix:** Add zod validation (as used in `src/app/api/council/sessions/route.ts:9`) and bounds-check `timeoutMs` (e.g. `> 0` and `<= max`); wrap JSON parsing in try/catch returning 400.

**Regression risk:** Malformed callers receive 400 instead of 500 — a behavioral fix, not a regression.

---

### P2-5 — Weak message input validation

**Location:** `src/app/api/council/conversations/[conversationId]/messages/route.ts:40, 122-126`
`content` is trimmed but not length-capped; `GET` accepts an unbounded `limit` (`Number.parseInt`, no clamp), allowing oversized payloads and large history dumps.

**Required fix:** Cap `content` length; clamp `limit` to a sane range (e.g. 1–100).

**Regression risk:** Clients sending very long messages or large `limit` values start receiving 400.

---

### P2-6 — User-controlled conversation history is interpolated into the model system prompt (prompt injection surface)

**Location:** `src/domains/council/runtime/claude-code-adapter.ts:183-241` (`buildPrompt`); `src/domains/council/orchestration.ts:1116-1150` (history passed into invocation)
User messages from `conversationHistory` are inserted verbatim into the prompt given to Claude, alongside the member's persona and operating instructions. A participant can inject instructions attempting to override the persona or extract system content.

**Required fix:** Treat all history as untrusted: delimit turns, escape/normalize content, and prefer a strict system-message separation if the Claude CLI supports it; log and review jailbreak attempts.

**Regression risk:** Prompt formatting changes may alter model tone/consistency; council persona tests should be re-run.

---

## Verification method

All line references were checked against the current on-disk files listed in scope. No repository changes were made by this review; the report itself is the deliverable. No commits were created (per project constraint: no commits/pushes without explicit user approval).
