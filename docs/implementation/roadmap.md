# Rose — Implementation Roadmap

> **Status:** Authoritative. docs/implementation/roadmap.md defines phase sequencing.
> **Last updated:** 2026-12-15
> **Version:** 0.1.0

---

## 1. V1 scope decision

The agreed V1 scope was narrowed to proving **Claude Code connectivity first** before investing in UI, database persistence, or organizational governance. The existence of a UI screen or database table does **not** count as proof that the associated capability is complete. A capability is complete only when it is implemented, tested, and verified end-to-end through Rose's pipeline.

## 2. Phase Overview

| Phase    | Stage                                           | Focus                                                                              | Status         |
| -------- | ----------------------------------------------- | ---------------------------------------------------------------------------------- | -------------- |
| **V1-1** | Runtime connectivity                            | Claude Code CLI availability + authentication + basic invocation                   | 🔄 In Progress |
| **V1-2** | Execution & conversation reliability            | Deterministic execution, duplicate prevention, error handling, cancellation, retry | ⏳ Planned     |
| **V1-3** | Workspace & project management                  | Local workspace organization, project scoping                                      | ⏳ Planned     |
| **V1-4** | Persistent memory & Git integration             | Decision log, knowledge base, Git-backed artifacts                                 | ⏳ Planned     |
| **V1-5** | Council & organizational governance             | 11-seat Council, founder quorum, candidate approvals                               | ⏳ Planned     |
| **V1-6** | Agent ecosystem & task delegation               | Specialist registry, agent invocation, task lifecycle                              | ⏳ Planned     |
| **V1-7** | Workflow automation & governance                | Approval queues, escalation, policy rules                                          | ⏳ Planned     |
| **V1-8** | Analytics, optimization & operational hardening | Metrics, performance hardening, accessibility, security audit                      | ⏳ Planned     |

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

> Not yet implemented. Do not treat UI or DB scaffolding as proof of completion.

---

## 6. Stage V1-4: Persistent memory & Git integration

**Goal:** Decision log, knowledge base, and Git-backed artifacts survive sessions.

**Deliverables:**

- SQLite + Drizzle persistence layer with migrations
- Decision log (append-only, immutable)
- Knowledge base + artifact storage
- Git integration for artifact versioning and diff review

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

- 45+ specialist agent profiles across six divisions
- Agent invocation through Claude Code subprocess
- Task creation, assignment, delegation, completion
- Artifact collection and storage

---

## 9. Stage V1-7: Workflow automation & governance

**Goal:** Approval queues, escalation timers, and policy enforcement.

**Deliverables:**

- Governance approval queue (request → approve/reject → audit)
- Escalation timers for overdue items
- Policy rules engine (structured governance rules)
- Rate limiting and operational controls

---

## 10. Stage V1-8: Analytics, optimization & operational hardening

**Goal:** Metrics, performance hardening, accessibility, security audit.

**Deliverables:**

- Analytics dashboards (council health, division velocity, specialist load)
- Lighthouse CI (Performance ≥90, Accessibility 100)
- WCAG 2.1 AA compliance
- Dependency audit, secret scan, CSP headers
- Final documentation review and cross-reference validation

---

## 11. Cross-References

- **PRD.md** §15 (MVP scope)
- **docs/implementation/current-status.md** (Live status)
- **docs/implementation/blockers.md** (Active blockers)
- **docs/architecture/api-contracts.md** (API conventions)
- **docs/security/permissions-model.md** (three-layer security)
- **docs/security/security-model.md** (local-only boundary)

_End of Roadmap. This document is authoritative for phase sequencing._
