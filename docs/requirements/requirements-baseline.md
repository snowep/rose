# Rose — Requirements Baseline

> **Status:** Approved interview decisions; implementation status tracked separately.
> **Source:** Completed 111-question Rose documentation interview.
> **Scope:** Product requirements, operational behavior, governance, workflow automation, platform constraints.
> **Implementation status:** See `docs/implementation/current-status.md`.
> **Roadmap:** See `docs/implementation/roadmap.md`.
> **Last verified:** 2026-12-17
> **Version:** 0.1.0

---

## 1. Purpose and authority

This document records the decisions from the completed 111-question
requirements interview. It is the canonical reference for translating
interview decisions into product requirements, implementation tasks,
and acceptance criteria.

A requirement being documented does **not** mean it has been implemented.
Implementation status must be supported by code, automated tests, and
end-to-end verification. A UI placeholder, type, schema table, or
documentation entry alone does not satisfy an implementation requirement.

## 2. Product scope

Rose is a local-first, single-user application that connects to Claude
Code and progressively provides workspaces, persistent memory, Git
integration, Council governance, an agent ecosystem, workflow
orchestration, analytics, and operational controls.

### V1 priorities

1. Claude Code connectivity and authentication.
2. Reliable execution, cancellation, recovery and streaming.
3. Workspace and project management.
4. Persistent memory and Git integration.
5. Council and organizational governance.
6. Agent identities, tasks and delegation.
7. Workflow automation and governance.
8. Analytics, optimization and operational hardening.

Later capabilities must not be treated as complete merely because
their database schema, types, API scaffolding or UI exists.

---

## 3. Requirements register (REQ-001 through REQ-111)

Each row records one interview decision. Fields:

| Field                   | Meaning                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| **ID**                  | Stable requirement identifier (REQ-001…REQ-111)                                                 |
| **Q**                   | Original interview question number                                                              |
| **Requirement**         | Agreed functionality                                                                            |
| **Phase**               | Roadmap destination                                                                             |
| **Status**              | Not Started / In Progress / Partially Implemented / Implemented / Verified / Blocked / Deferred |
| **Acceptance criteria** | Measurable completion conditions                                                                |
| **Evidence**            | Code, tests, verification commit                                                                |

### 3.1 Core product, runtime and users (Q1–Q10) — REQ-001 to REQ-010

| ID      | Q   | Requirement                                                                                                            | Phase       | Status      | Acceptance criteria                                     | Evidence                               |
| ------- | --- | ---------------------------------------------------------------------------------------------------------------------- | ----------- | ----------- | ------------------------------------------------------- | -------------------------------------- |
| REQ-001 | Q1  | Authenticated Claude Code CLI connectivity is the V1 priority                                                          | V1-1        | Verified    | Real authenticated prompt travels pipeline end-to-end   | execution `514a8aae`                   |
| REQ-002 | Q2  | Runtime features include authentication, diagnostics, message submission, response handling                            | V1-1        | Verified    | Availability, auth status, usability endpoints all pass | `tests/unit/runtime-adapter.test.ts`   |
| REQ-003 | Q3  | Streaming, conversation persistence, execution controls                                                                | V1-1, V1-2b | Verified    | `invokeStreaming` emits chunks; executions persisted    | streaming tests (19 total)             |
| REQ-004 | Q4  | Project context, multiple conversations                                                                                | V1-3        | Not Started | Multiple conversations per project                      | —                                      |
| REQ-005 | Q5  | Recovery and persistent memory                                                                                         | V1-2, V1-4  | Implemented | Startup recovery of interrupted discussions             | `tests/integration/migrations.test.ts` |
| REQ-006 | Q6  | Multiple workspaces and project-scoped/global conversations                                                            | V1-3        | Not Started | Workspace CRUD in SQLite                                | —                                      |
| REQ-007 | Q7  | Multiple tasks may execute concurrently across different workspaces                                                    | V1-3        | Not Started | Concurrent task execution                               | —                                      |
| REQ-008 | Q8  | Persistent memory covers project memory, user preferences, knowledge, task state, agent memory, conversation summaries | V1-4        | Not Started | Memory entities persist in SQLite                       | —                                      |
| REQ-009 | Q9  | Claude Code runs locally on same machine as Rose                                                                       | V1-1        | Verified    | `claude` CLI spawned via `child_process.spawn`          | adapter code                           |
| REQ-010 | Q10 | Rose is initially single-user                                                                                          | V1-1        | Verified    | Single Principal; no session cookies                    | auth tests                             |

### 3.2 Permissions, persistence and recovery (Q11–Q17) — REQ-011 to REQ-017

| ID      | Q   | Requirement                                                                                                                                  | Phase | Status      | Acceptance criteria                                    | Evidence                  |
| ------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------- | ------------------------------------------------------ | ------------------------- |
| REQ-011 | Q11 | Rose manages execution-level controls while preserving native Claude Code permission checks                                                  | V1-2  | Verified    | Error classification, cancellation access control      | governance tests          |
| REQ-012 | Q12 | SQLite is the persistent database                                                                                                            | V1-4  | Implemented | Migrations `drizzle/0000-0016` applied                 | migration tests           |
| REQ-013 | Q13 | Memory management combines automatic extraction/retrieval with user inspection, editing, correction, deletion                                | V1-4  | Not Started | Memory CRUD through UI                                 | —                         |
| REQ-014 | Q14 | Retrieval is contextual to workspace, task, conversation and agent                                                                           | V1-4  | Not Started | Context-aware retrieval filters by scope               | —                         |
| REQ-015 | Q15 | Conversation history permanent by default; archive, restore, export, user-controlled deletion                                                | V1-3  | Not Started | Conversation export and deletion                       | —                         |
| REQ-016 | Q16 | Automatic recovery required                                                                                                                  | V1-2  | Verified    | Interrupted executions reconciled on restart           | recovery tests            |
| REQ-017 | Q17 | Execution logs cover stdout, stderr, streaming events, tool activity, status changes, errors, timestamps, approvals, cancellations, recovery | V1-2b | Verified    | Event bus buffers all events; terminal state delivered | streaming event bus tests |

### 3.3 Git, files, secrets and backups (Q18–Q23) — REQ-018 to REQ-023

| ID      | Q   | Requirement                                                 | Phase | Status      | Acceptance criteria                                                     | Evidence              |
| ------- | --- | ----------------------------------------------------------- | ----- | ----------- | ----------------------------------------------------------------------- | --------------------- |
| REQ-018 | Q18 | Native Git management                                       | V1-4  | Not Started | Git status, diff, branch, stage, commit, push, pull                     | —                     |
| REQ-019 | Q19 | Git automation follows automatic-operation policy           | V1-4  | Not Started | Configurable Git automation                                             | —                     |
| REQ-020 | Q20 | File access configurable per workspace and execution        | V1-3  | Not Started | Workspace-scoped file access                                            | —                     |
| REQ-021 | Q21 | Secrets use secure encrypted storage                        | V1-4  | Not Started | Secrets not in plaintext                                                | —                     |
| REQ-022 | Q22 | Backups run automatically on a schedule                     | V1-4  | Not Started | Scheduled backups verified restorable                                   | —                     |
| REQ-023 | Q23 | Rose does not persist credential values in its own database | V1-2  | Verified    | `ANTHROPIC_BASE_URL`, `ANTHROPIC_AUTH_TOKEN` forwarded only, not stored | adapter env allowlist |

### 3.4 Interface and diagnostics (Q24–Q33) — REQ-024 to REQ-033

| ID      | Q   | Requirement                                  | Phase  | Status      | Acceptance criteria                         | Evidence              |
| ------- | --- | -------------------------------------------- | ------ | ----------- | ------------------------------------------- | --------------------- |
| REQ-024 | Q24 | Dashboard interface area                     | V1-1   | Implemented | App shell with health endpoint              | AppRouter tests       |
| REQ-025 | Q25 | Workspace manager interface area             | V1-3   | Not Started | Register/inspect/switch/remove workspaces   | —                     |
| REQ-026 | Q26 | Chat and conversation manager interface area | V1-3   | Not Started | Conversation threads as first-class objects | —                     |
| REQ-027 | Q27 | Execution monitor interface area             | V1-1   | Implemented | Executions visible with status              | orchestration tests   |
| REQ-028 | Q28 | Memory manager interface area                | V1-4   | Not Started | Memory inspect/edit/approve/reject          | —                     |
| REQ-029 | Q29 | Git manager interface area                   | V1-4   | Not Started | Repository state and file changes visible   | —                     |
| REQ-030 | Q30 | Settings interface area                      | V1-1   | Implemented | Configuration persisted in SQLite           | settings tests        |
| REQ-031 | Q31 | Diagnostics interface area                   | V1-1   | Implemented | CLI installation/auth/runtime diagnostics   | status endpoint tests |
| REQ-032 | Q32 | Backup manager interface area                | V1-4   | Not Started | Backup/restore through UI                   | —                     |
| REQ-033 | Q33 | Dark mode default; light mode optional       | DESIGN | Not Started | Dark default per ADR-003                    | DESIGN.md             |

### 3.5 Notifications (Q34) — REQ-034

| ID      | Q   | Requirement                                                                               | Phase | Status      | Acceptance criteria                   | Evidence |
| ------- | --- | ----------------------------------------------------------------------------------------- | ----- | ----------- | ------------------------------------- | -------- |
| REQ-034 | Q34 | In-app, browser push and desktop system notifications with configurable event preferences | V1-8  | Not Started | Notification preferences configurable | —        |

### 3.6 Platform, security and operational behavior (Q35–Q60) — REQ-035 to REQ-060

| ID      | Q   | Requirement                                                                                                                                                  | Phase | Status      | Acceptance criteria                                | Evidence                   |
| ------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----------- | -------------------------------------------------- | -------------------------- |
| REQ-035 | Q35 | Local web application on localhost                                                                                                                           | V1-1  | Verified    | Backend binds to `127.0.0.1` only                  | auth tests                 |
| REQ-036 | Q36 | Windows 10 and Windows 11 supported                                                                                                                          | V1-1  | Verified    | Clean install and production build on Windows      | CI                         |
| REQ-037 | Q37 | Rose runs as a managed background process                                                                                                                    | V1-1  | Implemented | Process lifecycle managed by adapter               | adapter code               |
| REQ-038 | Q38 | Network access is localhost-only                                                                                                                             | V1-1  | Verified    | External origins rejected with 403                 | auth tests                 |
| REQ-039 | Q39 | V1 uses trusted local Principal without separate login system                                                                                                | V1-1  | Verified    | Single Principal; no OAuth in V1                   | auth code                  |
| REQ-040 | Q40 | Uninstalling Rose preserves user data                                                                                                                        | V1-8  | Not Started | User data survives uninstall                       | —                          |
| REQ-041 | Q41 | Configuration stored in SQLite                                                                                                                               | V1-4  | Implemented | Drizzle schema with migrations                     | migration tests            |
| REQ-042 | Q42 | Error handling: user-friendly notifications, diagnostic logs, automatic recovery, technical details on demand                                                | V1-2  | Verified    | Structured error types; sanitized client responses | error classification tests |
| REQ-043 | Q43 | Logs support rotation, retention, archival, export, deletion                                                                                                 | V1-8  | Not Started | Log retention policies enforced                    | —                          |
| REQ-044 | Q44 | Concurrency configurable, isolated processes per workspace                                                                                                   | V1-3  | Not Started | Workspace-isolated execution                       | —                          |
| REQ-045 | Q45 | Execution timeouts adaptive                                                                                                                                  | V1-2  | Verified    | `awaitExecution` with configurable timeout cap     | lifecycle tests            |
| REQ-046 | Q46 | Workspace access isolated by default, configurable locking and controlled sharing                                                                            | V1-3  | Not Started | Workspace isolation enforced                       | —                          |
| REQ-047 | Q47 | Compatible Claude Code sessions resume automatically; manual resume and fresh-session options remain                                                         | V1-1  | Verified    | Resume interrupted discussions                     | recovery tests             |
| REQ-048 | Q48 | Rate limits detected and handled with provider guidance, queuing, exponential backoff, notifications                                                         | V1-8  | Not Started | Rate limit handling with backoff                   | —                          |
| REQ-049 | Q49 | Updates include verified backups, safe migrations, approval for destructive changes, rollback                                                                | V1-8  | Not Started | Migration rollback verified                        | —                          |
| REQ-050 | Q50 | Resource monitoring includes configurable limits, adaptive concurrency, pressure warnings                                                                    | V1-8  | Not Started | Resource monitoring dashboard                      | —                          |
| REQ-051 | Q51 | Crash recovery restores persisted state, reconciles interrupted executions, verifies database integrity, preserves logs                                      | V1-2  | Verified    | Startup recovery of interrupted discussions        | recovery tests             |
| REQ-052 | Q52 | Workspace registration: manual registration, optional scanning, automatic detection under user control                                                       | V1-3  | Not Started | Multi-workspace registration                       | —                          |
| REQ-053 | Q53 | Project relocation detected and handled through safe recovery and user confirmation                                                                          | V1-3  | Not Started | Path relocation recovery                           | —                          |
| REQ-054 | Q54 | Project context combines native Claude Code instruction files with Rose-managed context and defined precedence                                               | V1-3  | Not Started | Project context precedence defined                 | —                          |
| REQ-055 | Q55 | File changes monitored with history, diffs, protection rules and native Claude Code permissions                                                              | V1-4  | Not Started | File change monitoring                             | —                          |
| REQ-056 | Q56 | Conflicts preserve versions, provide diffs and require approval before destructive resolution                                                                | V1-4  | Not Started | Conflict resolution with approval                  | —                          |
| REQ-057 | Q57 | Memory conflicts preserve history, source reliability, timestamps; uncertain cases require user confirmation                                                 | V1-4  | Not Started | Memory conflict resolution                         | —                          |
| REQ-058 | Q58 | Memory organization supports hierarchy, metadata, tags, semantic search, keyword search, contextual retrieval                                                | V1-4  | Not Started | Memory search and retrieval                        | —                          |
| REQ-059 | Q59 | Memory generation supports automatic candidate identification, deduplication and updates with user review and control                                        | V1-4  | Not Started | Memory candidate workflow                          | —                          |
| REQ-060 | Q60 | Memory retention supports permanent important records, configurable expiration for temporary information, stale-memory detection, archival/deletion controls | V1-4  | Not Started | Memory retention policies                          | —                          |

### 3.7 Agent ecosystem and governance (Q61–Q95) — REQ-061 to REQ-095

| ID      | Q   | Requirement                                                                                                                                                    | Phase | Status                | Acceptance criteria                                | Evidence              |
| ------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------- | -------------------------------------------------- | --------------------- |
| REQ-061 | Q61 | Agent profiles database-managed, versioned, configurable                                                                                                       | V1-6  | Not Started           | Agent registry with profiles                       | —                     |
| REQ-062 | Q62 | Foundational identities and predefined roles supported                                                                                                         | V1-6  | Not Started           | Role definitions persisted                         | —                     |
| REQ-063 | Q63 | Responsibilities and authority boundaries explicit                                                                                                             | V1-6  | Not Started           | Authority boundaries documented per role           | —                     |
| REQ-064 | Q64 | Agent communication supports central orchestration, controlled direct communication, hierarchical delegation, shared task context                              | V1-6  | Not Started           | Delegation with audit trail                        | —                     |
| REQ-065 | Q65 | Agent evaluation covers outcomes, quality, reliability, efficiency, resource use, collaboration, user feedback, trends                                         | V1-8  | Not Started           | Agent metrics and evaluation                       | —                     |
| REQ-066 | Q66 | Failure handling supports diagnosis, safe retries, reassignment, escalation, state preservation                                                                | V1-2  | Verified              | Retry escape hatch; failed terminal rows retryable | lifecycle tests       |
| REQ-067 | Q67 | Delegation supports recommendations, authority rules, workload balancing, dependencies, sensitive-action approvals                                             | V1-6  | Not Started           | Delegation engine                                  | —                     |
| REQ-068 | Q68 | Skills have versioned definitions, permission boundaries, performance evaluation                                                                               | V1-6  | Not Started           | Skill definitions with permissions                 | —                     |
| REQ-069 | Q69 | Knowledge supports individual, shared and workspace-specific scopes, provenance, synchronization                                                               | V1-4  | Not Started           | Knowledge scopes enforced                          | —                     |
| REQ-070 | Q70 | Lifecycle management includes health monitoring, activation, suspension, appointment, retirement, succession controls                                          | V1-6  | Not Started           | Agent lifecycle audited                            | —                     |
| REQ-071 | Q71 | Council decisions use agendas, proposals, deliberation, quorum, voting thresholds, abstentions, conflict declarations, transcripts, permanent decision history | V1-5  | Partially Implemented | Quorum, voting, audit implemented; UI pending      | governance tests (24) |
| REQ-072 | Q72 | Initiatives support proposals, review, voting, implementation, milestones, completion review                                                                   | V1-7  | Not Started           | Initiative workflow                                | —                     |
| REQ-073 | Q73 | Accountability covers attendance, participation, responsibilities, decisions, voting, outcomes, performance                                                    | V1-5  | Partially Implemented | Attendance history preserved                       | governance tests      |
| REQ-074 | Q74 | Division Heads manage specialists under Council oversight                                                                                                      | V1-6  | Not Started           | Division-specialist management                     | —                     |
| REQ-075 | Q75 | Specialists support skill matching, cross-division collaboration, workload balancing, supervision                                                              | V1-6  | Not Started           | Specialist collaboration                           | —                     |
| REQ-076 | Q76 | Organizational restructuring requires simulation, review, approval, safe migration, historical preservation                                                    | V1-7  | Not Started           | Restructuring with rollback                        | —                     |
| REQ-077 | Q77 | Agent activity observable through status, task progress, communications, logs, tool activity, resource use, performance                                        | V1-8  | Not Started           | Observability dashboard                            | —                     |
| REQ-078 | Q78 | Security uses least privilege, scoped access, sensitive-action approval, credential isolation, permission expiry and revocation                                | V1-2  | Verified              | Error sanitization; allowlisted env only           | auth tests            |
| REQ-079 | Q79 | Task dependencies support execution graphs, parallelism, prerequisite enforcement, deadlock detection, overrides                                               | V1-7  | Not Started           | Dependency graph execution                         | —                     |
| REQ-080 | Q80 | Deliverables have centralized storage, versioning, attribution, review, export                                                                                 | V1-4  | Not Started           | Artifact collection and storage                    | —                     |
| REQ-081 | Q81 | Scheduling considers priorities, deadlines, dependencies, availability, workload, resource constraints                                                         | V1-7  | Not Started           | Cron and event triggers                            | —                     |
| REQ-082 | Q82 | No external-system integrations required in initial agent ecosystem decision                                                                                   | V1-6  | Not Started           | No external integrations in V1                     | —                     |
| REQ-083 | Q83 | Execution environments isolated by default with controlled shared resources and resource limits                                                                | V1-3  | Not Started           | Workspace isolation                                | —                     |
| REQ-084 | Q84 | Configuration changes versioned, validated, previewed, approved when sensitive, staged, reversible                                                             | V1-7  | Not Started           | Versioned configuration changes                    | —                     |
| REQ-085 | Q85 | Agent creation supports templates, cloning, reusable definitions, validation, governance-controlled activation                                                 | V1-6  | Not Started           | Agent template system                              | —                     |
| REQ-086 | Q86 | Agent testing includes automated tests, sandboxing, capability verification, permission checks, regression, benchmarks                                         | V1-8  | Not Started           | Agent test suite                                   | —                     |
| REQ-087 | Q87 | Agent releases use semantic versioning, immutable history, compatibility checks, staged rollout, rollback                                                      | V1-7  | Not Started           | Release gates                                      | —                     |
| REQ-088 | Q88 | Capacity management includes limits, dynamic concurrency, workload distribution, forecasts, overload protection                                                | V1-8  | Not Started           | Capacity controls                                  | —                     |
| REQ-089 | Q89 | Knowledge quality includes provenance, confidence, freshness, contradiction detection, deduplication, correction                                               | V1-4  | Not Started           | Knowledge quality controls                         | —                     |
| REQ-090 | Q90 | Disputes require evidence, mediation, escalation, documented resolution, appeal history                                                                        | V1-5  | Not Started           | Dispute resolution workflow                        | —                     |
| REQ-091 | Q91 | Knowledge access permission-scoped, auditable, revocable                                                                                                       | V1-4  | Not Started           | Knowledge access controls                          | —                     |
| REQ-092 | Q92 | Recommendations include evidence, confidence, impact, risk                                                                                                     | V1-8  | Not Started           | Recommendation engine                              | —                     |
| REQ-093 | Q93 | Reporting includes dashboards, scheduled reports, comparisons, resource/cost tracking, controlled exports                                                      | V1-8  | Not Started           | Reporting dashboard                                | —                     |
| REQ-094 | Q94 | Incidents include classification, alerts, ownership, escalation, remediation, verification, post-incident reviews                                              | V1-8  | Not Started           | Incident response                                  | —                     |
| REQ-095 | Q95 | Communication channels support central, direct, hierarchical, task and workspace scopes with access controls and searchable logs                               | V1-6  | Not Started           | Multi-scope communication                          | —                     |

### 3.8 Workflow automation and governance (Q96–Q111) — REQ-096 to REQ-111

| ID      | Q    | Requirement                                                                                                                                                                                                                                        | Phase | Status      | Acceptance criteria                                                           | Evidence |
| ------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------- | ----------------------------------------------------------------------------- | -------- |
| REQ-096 | Q96  | Visual workflow builder, reusable templates, event triggers, conditional branching, dependencies, parallel execution, approvals, retries, scheduling, versioning, monitoring, rollback                                                             | V1-7  | Not Started | Workflow definition supports branching, dependencies, parallel steps, retries | —        |
| REQ-097 | Q97  | Failure classification, configurable retries and backoff, checkpoint recovery, failed-step isolation, reassignment, compensating actions, escalation, state and log preservation                                                                   | V1-7  | Not Started | Failed steps isolated/reassigned with compensating actions                    | —        |
| REQ-098 | Q98  | Immutable records, step-level timelines, agent activity, inputs/outputs, state transitions, dependencies, approvals, retries, resource use, errors, checkpoints, search, export                                                                    | V1-7  | Not Started | Immutable execution history exportable                                        | —        |
| REQ-099 | Q99  | Least privilege, step-level permissions, isolated contexts, secret protection, approval gates, validation, policy enforcement, execution limits, audit trails, emergency cancellation                                                              | V1-7  | Not Started | Least-privilege step execution with emergency cancellation                    | —        |
| REQ-100 | Q100 | Schema validation, static analysis, dependency checks, unit/integration tests, sandbox simulation, permission/security tests, failure-path tests, performance benchmarks, regression tests, release gates                                          | V1-7  | Not Started | Release gates with schema validation and security tests                       | —        |
| REQ-101 | Q101 | Built-in and custom templates, reusable components, parameterization, versioning, ownership, permissions, approval, compatibility validation, publishing, cloning, rollback                                                                        | V1-7  | Not Started | Workflow templates reusable with rollback                                     | —        |
| REQ-102 | Q102 | Manual, scheduled and event-driven triggers, cron rules, timezone awareness, dependencies, concurrency controls, missed-run handling, retries, pause/resume, audit history                                                                         | V1-7  | Not Started | Triggers support cron, event-driven, manual with pause/resume                 | —        |
| REQ-103 | Q103 | Configurable risk-based checkpoints, multi-level approvals, designated approvers, delegation, timeouts, escalation, rejection, pause/resume, evidence, notifications, immutable audit history                                                      | V1-7  | Not Started | Multi-level approval workflows                                                | —        |
| REQ-104 | Q104 | Real-time dashboards, structured logs, distributed tracing, step metrics, dependency visualization, resource monitoring, latency tracking, error analysis, alerts, historical comparisons, diagnostic exports                                      | V1-8  | Not Started | Real-time dashboards with step metrics                                        | —        |
| REQ-105 | Q105 | Export/import, workspace migration, dependency and compatibility checks, secret-reference remapping, configuration transformation, version preservation, previews, validation, rollback, migration history                                         | V1-7  | Not Started | Workflow export/import with compatibility checks                              | —        |
| REQ-106 | Q106 | Defined states, ownership, activation, suspension, deprecation, dependency impact analysis, retirement approval, archival, restoration, active-execution migration, audit history                                                                  | V1-7  | Not Started | Lifecycle states with activation/suspension/deprecation                       | —        |
| REQ-107 | Q107 | Execution profiling, bottleneck detection, parallelization recommendations, caching, resource allocation, queue optimization, adaptive concurrency, benchmarks, regression detection, controlled optimization with measurable results and rollback | V1-8  | Not Started | Profiling and bottleneck detection with adaptive concurrency                  | —        |
| REQ-108 | Q108 | Configurable policies by data type and sensitivity, automatic archival, searchable archives, legal holds, integrity verification, restoration, export, privacy controls, authorized permanent deletion with audit records                          | V1-8  | Not Started | Configurable retention policies                                               | —        |
| REQ-109 | Q109 | Versioned API contracts, event-driven communication, shared orchestration, standardized module interfaces, transaction handling, dependency management, access controls, observability, backward compatibility, integration testing                | V1-7  | Not Started | Versioned API contracts with backward compatibility                           | —        |
| REQ-110 | Q110 | Formal change governance: versioned proposals, authorship, impact analysis, dependency checks, peer review, risk assessment, approval policies, staged deployment, compatibility validation, rollback, immutable audit history                     | V1-7  | Not Started | Versioned change proposals with impact analysis                               | —        |
| REQ-111 | Q111 | Centralized policy management, configurable rules, role- and risk-based enforcement, policy versioning, approval workflows, conflict detection, impact analysis, staged activation, policy testing, rollback, immutable enforcement history        | V1-8  | Not Started | Centralized policy management with versioning                                 | —        |

---

## 4. Canonical organizational structure

| Group                     | Count |
| ------------------------- | ----: |
| Council members           |    11 |
| Division Heads            |     6 |
| Specialists               |    45 |
| Total distinct identities |    62 |

The four permanent founders are equal:

1. Steve Jobs
2. Virgil Abloh
3. Shawn Stüssy
4. Kwon Ji-yong (G-Dragon)

Seats 5–11 are vacant at the initial founder seating stage.
Division Heads are not Council members.

Ordinary Council quorum is 6 of 11. Initial founder seating requires
four attending permanent founders. Founder approval for candidate
appointments is 3 of 4.

Canonical specialist allocation:

| Division              | Specialists |
| --------------------- | ----------: |
| Development           |           9 |
| Marketing             |           7 |
| Finance               |           7 |
| Creative              |          10 |
| Research-Intelligence |           5 |
| Business-Operations   |           7 |
| **Total**             |      **45** |

---

## 5. Platform constraints

- Windows 10/11.
- Localhost-only application.
- Single Principal in V1.
- SQLite persistence.
- Claude Code CLI as the only V1 AI runtime.
- Multiple isolated workspaces.
- Responsive desktop, tablet and mobile interface.
- Dark mode by default; optional light mode.
- Standard MUI components and editorial visual direction.
- Preserve user data on uninstall.
- No external agent-system integrations in the initial scope.

---

## 6. Implementation status policy

Each requirement must be marked:

- **Not Started** — No implementation work.
- **In Progress** — Implementation work underway.
- **Partially Implemented** — Some acceptance criteria met; others pending.
- **Implemented** — Working code exists.
- **Verified** — Working code plus automated tests and end-to-end evidence.
- **Blocked** — Implementation blocked by dependency or decision.
- **Deferred** — Deliberately postponed to a later phase.

"Implemented" requires working code. "Verified" additionally requires
automated tests and end-to-end evidence appropriate to the requirement.

A UI placeholder, type, schema table, or documentation entry alone
does not satisfy an implementation requirement.

---

## 7. Deferred interview continuation

Question 112 (workflow security incidents) was presented after the
111-question interview but has not been answered. It is excluded from
this 111-question baseline until a separate decision is recorded.

---

## 8. Cross-References

- **PRD.md** §7 — Requirements baseline reference
- **DESIGN.md** — UI/UX specifications
- **docs/implementation/roadmap.md** — Phase sequencing and milestones
- **docs/implementation/current-status.md** — Live implementation status
- **docs/security/security-model.md** — Security architecture
- **docs/security/permissions-model.md** — Access control layers
