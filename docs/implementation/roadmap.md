# Rose — Implementation Roadmap

> **Status:** Authoritative. docs/implementation/roadmap.md defines phase sequencing.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. V1 scope decision

The agreed V1 scope was narrowed to proving **Claude Code connectivity first** before investing in UI, database persistence, or organizational governance. The existence of a UI screen or database table does **not** count as proof that the associated capability is complete. A capability is complete only when it is implemented, tested, and verified end-to-end through Rose's pipeline.

## 2. Phase Overview

| Phase     | Stage                                           | Focus                                                                              | Status         | Last verified                                    |
| --------- | ----------------------------------------------- | ---------------------------------------------------------------------------------- | -------------- | ------------------------------------------------ |
| **V1-1**  | Runtime connectivity                            | Claude Code CLI availability + authentication + basic invocation                   | ✅ Done        | 2026-12-15 (commit eee2058 / execution 514a8aae) |
| **V1-2**  | Execution & conversation reliability            | Deterministic execution, duplicate prevention, error handling, cancellation, retry | ✅ Done        | 2026-12-08                                       |
| **V1-2b** | Streaming execution & SSE transport             | invokeStreaming, event bus, terminal state, replay cursors, multiple subscribers   | ✅ Done        | 2026-12-17 (commit c6aee83)                      |
| **V1-3**  | Workspace & project management                  | Local workspace organization, project scoping                                      | ⏳ Not Started | —                                                |
| **V1-4**  | Persistent memory & Git integration             | Decision log, knowledge base, Git-backed artifacts                                 | ⏳ Not Started | —                                                |
| **V1-5**  | Council & organizational governance             | 11-seat Council, founder quorum, candidate approvals                               | 🔄 In Progress | 2026-12-08                                       |
| **V1-6**  | Agent ecosystem & task delegation               | Specialist registry, agent invocation, task lifecycle                              | ⏳ Not Started | —                                                |
| **V1-7**  | Workflow automation & governance                | Workflow engine, governance, security, reliability, integration milestones         | ⏳ Not Started | —                                                |
| **V1-8**  | Analytics, optimization & operational hardening | Optimization, observability, retention, operational hardening                      | ⏳ Not Started | —                                                |

---

## 3. Stage V1-1: Runtime connectivity

**Goal:** Prove Claude Code CLI is installed, authenticated, and invokable through Rose's pipeline.

**Deliverables:**

- Runtime adapter wraps `claude` CLI subprocess invocation (spawn, abort signaling, timeout)
- `claude --version` availability check
- `claude auth status` authentication check
- `claude -p` verification probe (user-initiated, rate-limited)
- `GET /api/council/claude-code/status` reports three-tier readiness (installed / authenticated / executionReady)
- `POST /api/council/claude-code/verify-usability` triggers a real prompt execution

**Exit criteria:**

- Real authenticated prompt travels Rose's pipeline end-to-end (prompt → execution → response persisted in SQLite → survives reload + restart)
- Status endpoint returns correct readiness tier without fabricating connected state

---

## 4. Stage V1-2: Execution & conversation reliability

**Goal:** Make council execution and conversation handling deterministic and recoverable.

**Deliverables:**

- Atomic duplicate-prevention for concurrent member+trigger dispatch
- Terminal row retry escape hatch (failed/completed/cancelled rows may be retried)
- Error classification (unavailable, auth, permission, timeout, execution, cancelled) persisted to DB
- `awaitExecution` with configurable timeout cap (504 on expiry, execution completes asynchronously)
- Cancellation access control (reject cancel when conversation missing/inactive)
- Sanitized error responses (no member IDs, seat numbers, agent IDs leaked to clients)
- Startup recovery of interrupted discussions

**Exit criteria:**

- Duplicate dispatch prevented under concurrency; terminal rows retryable
- Errors persisted with structured error_type; sanitized on client
- Execution await completes or returns 504; completion persists regardless

---

## 5. Stage V1-3: Workspace & project management

**Goal:** Local workspace organization and project scoping for single-user operation.

**Deliverables:**

- Local workspace root resolution
- Project-scoped task and artifact directories
- Workspace-level configuration (no cloud sync)

### Measurable task breakdown

| Task ID | Task                     | Status      | Acceptance criterion                                                    | Evidence |
| ------- | ------------------------ | ----------- | ----------------------------------------------------------------------- | -------- |
| V1-3.1  | Workspace data model     | Not Started | Workspace CRUD persists in SQLite                                       | —        |
| V1-3.2  | Workspace registration   | Not Started | User can register multiple local projects                               | —        |
| V1-3.3  | Workspace discovery      | Not Started | Optional scanning identifies eligible project directories               | —        |
| V1-3.4  | Workspace switching      | Not Started | Active workspace correctly reflected throughout Rose                    | —        |
| V1-3.5  | Project context          | Not Started | Each execution receives the correct workspace context                   | —        |
| V1-3.6  | Workspace isolation      | Not Started | Execution cannot accidentally use another workspace's working directory | —        |
| V1-3.7  | Path relocation recovery | Not Started | Missing or moved project paths detected and recoverable                 | —        |
| V1-3.8  | Workspace configuration  | Not Started | Per-workspace settings persist and survive restart                      | —        |
| V1-3.9  | Workspace UI             | Not Started | Register, inspect, switch and remove workspaces                         | —        |
| V1-3.10 | Workspace E2E            | Not Started | Multi-workspace workflows pass on desktop and mobile                    | —        |

**Phase exit:** Two or more registered workspaces can run independent conversations without context leakage.

> Not yet implemented. Do not treat UI or DB scaffolding as proof of completion.

---

## 6. Stage V1-4: Persistent memory & Git integration

**Goal:** Decision log, knowledge base, and Git-backed artifacts survive sessions.

**Deliverables:**

- SQLite + Drizzle persistence layer with migrations
- Decision log (append-only, immutable)
- Knowledge base + artifact storage
- Git integration for artifact versioning and diff review

### Measurable task breakdown

| Task ID | Task                       | Status      | Acceptance criterion                                             | Evidence |
| ------- | -------------------------- | ----------- | ---------------------------------------------------------------- | -------- |
| V1-4.1  | Memory schema              | Not Started | Project, user, knowledge, task and agent memory entities persist | —        |
| V1-4.2  | Memory creation            | Not Started | Memory candidates can be created from conversation context       | —        |
| V1-4.3  | Memory review              | Not Started | User can inspect, edit, approve and reject candidates            | —        |
| V1-4.4  | Memory retrieval           | Not Started | Context-aware retrieval filters by workspace, task and agent     | —        |
| V1-4.5  | Memory search              | Not Started | Keyword and semantic retrieval supported                         | —        |
| V1-4.6  | Memory conflict resolution | Not Started | Conflicting memories preserve provenance and history             | —        |
| V1-4.7  | Memory privacy             | Not Started | Sensitive data excluded or protected according to policy         | —        |
| V1-4.8  | Memory retention           | Not Started | Permanent and temporary memory policies enforced                 | —        |
| V1-4.9  | Git status and diff        | Not Started | Rose shows repository state and file changes                     | —        |
| V1-4.10 | Git operations             | Not Started | Branch, stage, commit, push and pull operations work             | —        |
| V1-4.11 | Git safety                 | Not Started | Destructive operations require agreed controls                   | —        |
| V1-4.12 | Backup and restore         | Not Started | Scheduled backups can be verified and restored                   | —        |
| V1-4.13 | Export and deletion        | Not Started | Supported data exports and authorized deletion work              | —        |
| V1-4.14 | Memory/Git E2E             | Not Started | Persistence, recovery and workspace isolation pass               | —        |

**Phase exit:** Memory survives restarts, is inspectable and controllable by the user, and Git operations are safely available through Rose.

> The SQLite schema, migrations (`drizzle/0000-0016`), and `_journal.json` exist for council sessions and members. General memory/Git integration is planned.

---

## 7. Stage V1-5: Council & organizational governance

**Goal:** 11-seat Council with founder quorum, candidate approvals, and organizational structure.

**Deliverables:**

- Council sessions: convene, start, complete, cancel
- Quorum calculation from **actual attendees** (`leftAt == null`), not participant list membership
- Initial founder seating session: quorum = 4 attending permanent founders
- Ordinary Council sessions: quorum = 6 attending members
- Candidate nomination, founder approval (3-of-4), appointment audit
- Division Heads are **not** Council members; no Chair or founder hierarchy
- Attendance history preserved (join/departure events with timestamps)

**Exit criteria:**

- Founder seating session quorum requires four attending founders
- Ordinary Council quorum requires six attending members
- Adding to participant list does not automatically count as present
- Attendance changes are auditable

---

## 8. Stage V1-6: Agent ecosystem & task delegation

**Goal:** Specialist registry and task lifecycle.

**Deliverables:**

- 45 specialist agent profiles across six divisions
- Agent invocation through Claude Code subprocess
- Task creation, assignment, delegation, completion
- Artifact collection and storage

### Measurable task breakdown

| Task ID | Task                     | Status      | Acceptance criterion                                        | Evidence |
| ------- | ------------------------ | ----------- | ----------------------------------------------------------- | -------- |
| V1-6.1  | Agent identity model     | Not Started | 62 distinct identities represented without overlap          | —        |
| V1-6.2  | Organizational structure | Not Started | 11 Council, 6 Division Heads, 45 specialists                | —        |
| V1-6.3  | Division configuration   | Not Started | All six division allocations match canonical counts         | —        |
| V1-6.4  | Agent profiles           | Not Started | Personality, expertise, role and authority configurable     | —        |
| V1-6.5  | Agent lifecycle          | Not Started | Appointment, activation, suspension and retirement audited  | —        |
| V1-6.6  | Task model               | Not Started | Task creation, assignment and completion persist            | —        |
| V1-6.7  | Delegation engine        | Not Started | Hierarchical and controlled cross-division delegation works | —        |
| V1-6.8  | Agent communication      | Not Started | Messages and task context are traceable                     | —        |
| V1-6.9  | Agent memory             | Not Started | Individual and shared knowledge access follows permissions  | —        |
| V1-6.10 | Agent monitoring         | Not Started | Activity, failures and performance are inspectable          | —        |
| V1-6.11 | Agent governance         | Not Started | Approval and authority boundaries enforced                  | —        |
| V1-6.12 | Agent E2E                | Not Started | Delegation, execution and artifact delivery pass end-to-end | —        |

**Phase exit:** Complete delegation flow from task creation through artifact delivery.

---

## 9. Stage V1-7: Workflow automation & governance

**Goal:** Define and plan the workflow automation platform. Requirements Q96–Q111 are **planned capabilities**, not implemented features. No UI screen, database table, or type definition counts as implementation.

### V1-7a: Workflow engine (Q96, Q97, Q98, Q101, Q102)

**Requirements (from interview Q96–Q98, Q101, Q102):**

- **Q96:** Visual workflow builder, reusable templates, event triggers, branching, dependencies, parallel execution, approvals, retries, scheduling, versioning, monitoring and rollback
- **Q97:** Failure classification, retry/backoff, checkpoint recovery, failed-step isolation, reassignment, compensating actions and escalation
- **Q98:** Immutable execution history, step timelines, agent activity, inputs/outputs, approvals, resource usage and exportable audit trails
- **Q101:** Built-in/custom templates, reusable components, parameters, ownership, permissions, publishing, compatibility checks and rollback
- **Q102:** Manual, scheduled and event-driven triggers, cron, timezone awareness, concurrency controls, missed-run handling, pause/resume and retries

**V1-7a task breakdown**

| Task ID | Requirement | Measurable acceptance criterion                                  | Status      |
| ------- | ----------- | ---------------------------------------------------------------- | ----------- |
| V1-7.1  | Q96         | Valid workflow definitions support typed steps and dependencies  | Not Started |
| V1-7.2  | Q96         | User can create and edit a workflow visually                     | Not Started |
| V1-7.3  | Q96         | Sequential, parallel and conditional steps execute correctly     | Not Started |
| V1-7.4  | Q97         | Retry, backoff, checkpoints and reassignment work                | Not Started |
| V1-7.5  | Q98         | Immutable step-level history is searchable and exportable        | Not Started |
| V1-7.6  | Q99         | Least-privilege step execution is enforced                       | Not Started |
| V1-7.7  | Q100        | Schema, dependency, security and failure-path tests gate release | Not Started |
| V1-7.8  | Q101        | Templates can be cloned, versioned, published and rolled back    | Not Started |
| V1-7.9  | Q102        | Manual, cron and event triggers work with timezone handling      | Not Started |
| V1-7.10 | Q103        | Multi-level approvals, delegation and escalation work            | Not Started |

**Acceptance criteria (planned, not implemented):**

- Workflow definition supports branching, dependencies, parallel steps, retries, scheduling
- Failed steps can be isolated and reassigned with compensating actions
- Execution history is immutable and exportable
- Triggers support cron, event-driven, and manual invocation with pause/resume

### V1-7b: Workflow governance & change control (Q103, Q110)

**Requirements (from interview Q103, Q110):**

- **Q103:** Risk-based approvals, multiple approval levels, designated approvers, delegation, timeout, escalation, rejection and audit evidence
- **Q110:** Formal change governance: versioned proposals, authorship, impact analysis, dependency checks, peer review, risk assessment, approvals, staged deployment, compatibility validation, rollback and immutable audit history

**V1-7b task breakdown**

| Task ID | Requirement | Measurable acceptance criterion                                 | Status      |
| ------- | ----------- | --------------------------------------------------------------- | ----------- |
| V1-7.11 | Q103        | Multi-level approvals, delegation and escalation work           | Not Started |
| V1-7.12 | Q110        | Changes have proposals, impact analysis, approvals and rollback | Not Started |

**Acceptance criteria (planned, not implemented):**

- Multi-level approval workflows with designated approvers and delegation
- Versioned change proposals with impact analysis and peer review
- Immutable audit history for all governance actions

### V1-7c: Workflow security & policy (Q99, Q100, Q111)

**Requirements (from interview Q99, Q100, Q111):**

- **Q99:** Least-privilege execution, step permissions, isolation, secret protection, validation, policy enforcement and emergency cancellation
- **Q100:** Schema validation, static analysis, dependency checks, automated tests, sandbox simulation, security tests, failure-path tests and release gates
- **Q111:** Centralized policy management, configurable rules, role/risk-based enforcement, policy versioning, approval workflows, conflict detection, impact analysis, staged activation, policy testing, rollback and immutable enforcement history

**V1-7c task breakdown**

| Task ID | Requirement | Measurable acceptance criterion                            | Status      |
| ------- | ----------- | ---------------------------------------------------------- | ----------- |
| V1-7.13 | Q109        | Versioned API and event contracts pass compatibility tests | Not Started |
| V1-7.14 | Q111        | Central policies are versioned, tested and enforceable     | Not Started |

**Acceptance criteria (planned, not implemented):**

- Least-privilege step execution with secret protection and emergency cancellation
- Centralized policy management with versioning and conflict detection
- Release gates with schema validation and security tests

### V1-7d: Workflow reliability & integration (Q105, Q106, Q109)

**Requirements (from interview Q105, Q106, Q109):**

- **Q105:** Workflow export/import, workspace migration, compatibility checks, secret remapping, migration previews, validation and rollback
- **Q106:** Lifecycle states, ownership, activation/suspension, deprecation, impact analysis, retirement approval, archival and restoration
- **Q109:** Versioned API contracts, event-driven communication, shared orchestration, transaction handling, dependency management, access controls, observability, backward compatibility and integration tests

**V1-7d task breakdown**

| Task ID | Requirement  | Measurable acceptance criterion                                         | Status      |
| ------- | ------------ | ----------------------------------------------------------------------- | ----------- |
| V1-7.15 | Q105         | Export/import and migration previews work                               | Not Started |
| V1-7.16 | Q106         | Activation, suspension, deprecation and retirement are controlled       | Not Started |
| V1-7.17 | Q109         | Versioned API and event contracts pass compatibility tests              | Not Started |
| V1-7.18 | Not answered | Await a requirements decision before defining final acceptance criteria | Not Started |

---

## 10. Stage V1-8: Analytics, optimization & operational hardening

**Goal:** Harden workflow execution with optimization, observability, retention, and operational controls. Requirements Q107–Q108 are **planned capabilities**, not implemented features.

### V1-8a: Workflow optimization & observability (Q104, Q107)

**Requirements (from interview Q104, Q107):**

- **Q104:** Real-time dashboards, structured logs, distributed tracing, step metrics, dependency visualization, resource monitoring, alerting and exports
- **Q107:** Profiling, bottleneck detection, parallelization recommendations, caching, resource allocation, queue optimization, adaptive concurrency, benchmarks and regression detection

**V1-8a task breakdown**

| Task ID | Requirement | Measurable acceptance criterion                                              | Status      |
| ------- | ----------- | ---------------------------------------------------------------------------- | ----------- |
| V1-8.1  | Q104        | Real-time dashboards with step metrics and dependency visualization          | Not Started |
| V1-8.2  | Q107        | Profiling and bottleneck detection with adaptive concurrency recommendations | Not Started |
| V1-8.3  | Q107        | Benchmarks and regression detection for workflow performance                 | Not Started |

**Acceptance criteria (planned, not implemented):**

- Real-time dashboards with step metrics and dependency visualization
- Profiling and bottleneck detection with adaptive concurrency recommendations
- Benchmarks and regression detection for workflow performance

### V1-8b: Workflow retention & archival (Q108)

**Requirements (from interview Q108):**

- **Q108:** Configurable retention by data type and sensitivity, automatic archival, searchable archives, legal holds, integrity verification, restoration, export and authorized permanent deletion

**V1-8b task breakdown**

| Task ID | Requirement | Measurable acceptance criterion                              | Status      |
| ------- | ----------- | ------------------------------------------------------------ | ----------- |
| V1-8.4  | Q108        | Configurable retention policies by data type and sensitivity | Not Started |
| V1-8.5  | Q108        | Automatic archival with searchable archives and legal holds  | Not Started |
| V1-8.6  | Q108        | Integrity verification and authorized permanent deletion     | Not Started |

**Acceptance criteria (planned, not implemented):**

- Configurable retention policies by data type and sensitivity
- Automatic archival with searchable archives and legal holds
- Integrity verification and authorized permanent deletion

---

## 11. Cross-References

- **PRD.md** §15 (MVP scope)
- **docs/implementation/current-status.md** (Live status)
- **docs/implementation/blockers.md** (Active blockers)
- **docs/architecture/api-contracts.md** (API conventions)
- **docs/security/permissions-model.md** (three-layer security)
- **docs/security/security-model.md** (local-only boundary)
- **docs/requirements/requirements-baseline.md** (111-question requirements baseline)

_End of Roadmap. This document is authoritative for phase sequencing. Requirements marked "planned" are not implemented._
