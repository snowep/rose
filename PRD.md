# Rose — Product Requirements Document

> **Status:** Authoritative. Root PRD.md is the single source of truth for product requirements.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Product Vision and Purpose

**Rose** is a personal AI command center and agent ecosystem. It provides a unified interface for interacting with an 11-seat AI Council, six organizational divisions, 45+ specialist agents, persistent organizational memory, task delegation, governance workflows, and operational analytics — all running on the **Claude Code runtime**.

Rose replaces ad-hoc chat interactions with a structured, governed, auditable system where every AI agent has a defined role, authority boundary, and accountability trace.

---

## 2. Product Mission and Principles

| Principle                         | Description                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Governance-first**              | Every agent action is traceable, approvable, and auditable. No shadow execution.                                     |
| **Claude Code native**            | Built exclusively on the Claude Code CLI/runtime. No MCP servers, no Hermes Agent, no external orchestration layers. |
| **Persistent memory**             | Organizational state survives sessions. Decisions, context, and artifacts accumulate.                                |
| **Human-in-the-loop**             | Governance workflows require explicit human approval for high-impact actions.                                        |
| **Division of labor**             | Six divisions with specialized heads and 45 specialists — no generalist "do everything" agents.                      |
| **Local-first, cloud-optional**   | Runs on the developer's machine. Cloud sync is a later phase, not a dependency.                                      |
| **Transparency over convenience** | Explicit delegation, visible context, auditable history.                                                             |

---

## 3. Target Users and Actors

| Actor                  | Description                                                      | Authority                                                          |
| ---------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Principal (Human)**  | Owner/operator of the Rose instance. Ultimate authority.         | Full — approves governance gates, defines strategy, owns all data. |
| **Council Member**     | Permanent Founder (seats 1-4) or appointed at-large member.      | Council voting authority; participates in sessions.                |
| **Division Heads (6)** | Lead each organizational division. Manage specialists.           | Division-scope execution authority; budget within allocation.      |
| **Specialists (45)**   | Role-specific agents (research, engineering, design, ops, etc.). | Task-scope execution authority; no cross-division authority.       |
| **Governance Engine**  | Automated policy enforcement (not an agent).                     | Enforces approval rules, rate limits, audit logging.               |

---

## 4. User Roles and Authority Boundaries

```text
Principal
│
├── Council — 11 seats — strategic direction, major decisions
│   ├── Permanent Founders — seats 1–4
│   │   (Steve Jobs, Virgil Abloh, Shawn Stüssy, Kwon Ji-yong — all equal; no Chair)
│   └── At-large Members — seats 5–11 (vacant until governance appointment)
│
└── Operational Organization
    ├── Division Heads — 6 (NOT Council members)
    └── Specialists — 45 across six canonical divisions:
        ├── Development — 9
        ├── Marketing — 7
        ├── Finance — 7
        ├── Creative — 10
        ├── Research-Intelligence — 5
        └── Business-Operations — 7
```

**Authority rules:**

- Principal approves: Council composition changes, budget reallocation >10%, external integrations, data export.
- Council approves: Division charter changes, new specialist roles, cross-division initiatives.
- Division Heads approve: Specialist task assignments within division, internal resource allocation.
- Specialists execute: Assigned tasks only. No autonomous scope expansion.

**Governance thresholds:**

- Council quorum: 6 of 11 seats (ordinary sessions); initial founder seating session quorum requires four attending founders.
- Founder approval for candidate appointments: 3 of 4 permanent founders.

---

## 5. Core Capabilities and Functional Requirements

### 5.1 AI Council (11 seats)

- **FR-C1:** Council session management — convene, record, archive.
- **FR-C2:** Voting and decision logging — quorum, majority, dissent tracking.
- **FR-C3:** Council member profiles — role, tenure, voting history, specialization.
- **FR-C4:** Founder approval workflow (3-of-4 permanent founders for candidate appointments).

### 5.2 Organizational Divisions (6)

- **FR-D1:** Division dashboard — health, capacity, active tasks, blockers.
- **FR-D2:** Division Head workspace — specialist roster, task queue, approvals.
- **FR-D3:** Cross-division dependency tracking.

### 5.3 Agent Profiles and Conversations

- **FR-A1:** Agent registry — 45+ specialists with immutable role definitions.
- **FR-A2:** Conversation threads — persistent, searchable, linked to tasks.
- **FR-A3:** Context injection — Council decisions, division policies, memory.
- **FR-A4:** Agent-to-agent delegation with audit trail.

### 5.4 Persistent Organizational Memory

- **FR-M1:** Decision log — every Council vote, Division Head approval, Principal directive.
- **FR-M2:** Knowledge base — structured, versioned, tagged by division/topic.
- **FR-M3:** Artifact store — code, docs, designs, research outputs.
- **FR-M4:** Memory query — semantic search, temporal filters, provenance.

### 5.5 Task Delegation and Execution

- **FR-T1:** Task creation — from Principal, Council, Division Heads, or specialists.
- **FR-T2:** Assignment — explicit assignee, scope, deadline, acceptance criteria.
- **FR-T3:** Progress tracking — status, blockers, time spent, artifacts produced.
- **FR-T4:** Completion verification — Principal/Division Head sign-off.

### 5.6 Governance and Approval Workflows

- **FR-G1:** Policy engine — rules for what requires approval at each level.
- **FR-G2:** Approval queues — pending items grouped by approver.
- **FR-G3:** Audit trail — immutable log of every governance action.
- **FR-G4:** Escalation — automatic routing when deadlines pass or conflicts arise.

### 5.7 Operational Dashboards and Analytics

- **FR-O1:** Council health — attendance, decision velocity, dissent rate.
- **FR-O2:** Division throughput — tasks completed, cycle time, quality signals.
- **FR-O3:** Specialist utilization — workload, skill gaps, burnout risk.
- **FR-O4:** Memory growth — knowledge base size, query patterns, staleness.

---

## 6. Non-Functional Requirements

| Category            | Requirement                                                                          |
| ------------------- | ------------------------------------------------------------------------------------ |
| **Performance**     | Page loads <2s; API responses <500ms; supports 100+ concurrent conversation threads. |
| **Reliability**     | 99.9% uptime for local operation; zero data loss on crash; graceful degradation.     |
| **Security**        | No secrets in code; env-validated config; audit log immutability; local-first data.  |
| **Accessibility**   | WCAG 2.1 AA; keyboard navigation; screen reader support; high-contrast mode.         |
| **Responsiveness**  | Desktop (≥1024px), tablet (768–1023px), mobile (≤767px) — all core flows.            |
| **Maintainability** | Strict TypeScript; atomic design components; domain boundaries; test coverage ≥80%.  |
| **Portability**     | Runs on Windows, macOS, Linux via Node.js 22+; no native dependencies.               |

---

## 7. The 39-Question UI Interview Specification

> **Source:** Completed UI interview establishing design direction. All decisions below are binding.

### Visual Language & Art Direction

1. **Q1:** Dark-first theme with Council Chamber aesthetic — approved.
2. **Q2:** Accent color: magenta/pink primary (#c2185b), purple secondary (#7b1fa2) — approved.
3. **Q3:** No gradients, no glows, no "AI purple" clichés — approved.
4. **Q4:** Sharp, architectural typography (Inter) — approved.
5. **Q5:** High information density, not "airy" — approved.

### Layout & Structure

6. **Q6:** Single-page app with persistent left rail navigation — approved.
7. **Q7:** Council Chamber as central view, not a modal — approved.
8. **Q8:** Division offices as distinct visual zones with color coding — approved.
9. **Q9:** Persistent header with Rose logo, environment indicator, Principal avatar — approved.
10. **Q10:** No hamburger menus on desktop — approved.

### Navigation & Information Architecture

11. **Q11:** Primary nav: Council → Divisions → Memory → Tasks → Governance → Analytics — approved.
12. **Q12:** Contextual secondary nav per division — approved.
13. **Q13:** Deep linking to every agent, task, decision, document — approved.
14. **Q14:** Command palette (⌘K) for power users — approved.
15. **Q15:** Breadcrumb trail for nested contexts — approved.

### Council Chamber

16. **Q16:** 11 seats visualized as equal positions around a table — approved.
17. **Q17:** Real-time presence, voting state, speaking indicator — approved.
18. **Q18:** Decision cards with vote breakdown, rationale, dissent — approved.
19. **Q19:** Session timeline with replay capability — approved.
20. **Q20:** Founder approval tools: nomination, evaluation, 3-of-4 founder vote tracking — approved.

### Division Offices

21. **Q21:** Each division has a distinct accent color and icon — approved.
22. **Q22:** Division Head workspace shows specialist roster, capacity, queue — approved.
23. **Q23:** Specialist cards: role, current task, status, last active — approved.
24. **Q24:** Task board (kanban) per division — approved.
25. **Q25:** Cross-division dependency lines — approved.

### Agent & Conversation Interface

26. **Q26:** Conversation threads as first-class objects, not chat bubbles — approved.
27. **Q27:** Context panel: task spec, relevant memory, governance rules — approved.
28. **Q28:** Agent output: structured (decisions, artifacts, questions) not free text — approved.
29. **Q29:** Delegation UI: pick target, define scope, set deadline, attach context — approved.
30. **Q30:** Conversation search: by agent, task, date, decision reference — approved.

### Memory, Tasks, Analytics, Settings

31. **Q31:** Memory as graph view (entities + relationships) + list view — approved.
32. **Q32:** Task detail: spec, assignments, history, artifacts, approvals — approved.
33. **Q33:** Analytics: Council health, division velocity, specialist load — approved.
34. **Q34:** Settings: Principal profile, Council composition, division charters, policies — approved.
35. **Q35:** Export/import of organizational state — approved.

### Interaction & Motion

36. **Q36:** Subtle motion: 150ms transitions, no parallax — approved.
37. **Q37:** Loading: skeleton screens, not spinners — approved.
38. **Q38:** Empty states: actionable guidance, not illustrations — approved.
39. **Q39:** Error states: inline, recoverable, with audit link — approved.

---

## 8. Council Structure and Governance Requirements

| Element            | Specification                                                                         |
| ------------------ | ------------------------------------------------------------------------------------- |
| **Seats**          | 11 fixed seats (4 permanent founders at seats 1-4, 7 vacant at-large seats 5-11)      |
| **Term**           | Founders: permanent; At-large: appointed via Initial Founder Seating Session          |
| **Quorum**         | 6 of 11 for binding ordinary Council decisions                                        |
| **Voting**         | Simple majority of active participating members                                       |
| **Sessions**       | Ordinary Council Meeting (quorum 6) + Initial Founder Seating Session (founders only) |
| **Minutes**        | Immutable, auto-generated, linked to decisions                                        |
| **Founder powers** | Equal standing; 3-of-4 approval required for candidate appointments                   |

---

## 9. Organizational Structure and Staff Counts

| Division                  | Head | Specialists | Focus                                                   |
| ------------------------- | ---- | ----------- | ------------------------------------------------------- |
| **Development**           | 1    | 10          | Code, architecture, infrastructure, tooling             |
| **Marketing**             | 1    | 8           | Growth, positioning, campaigns, community               |
| **Finance**               | 1    | 6           | Budgeting, forecasting, cost control, reporting         |
| **Creative**              | 1    | 7           | UI/UX, visual systems, motion, accessibility, brand     |
| **Research-Intelligence** | 1    | 7           | Literature review, experiments, benchmarks, synthesis   |
| **Business-Operations**   | 1    | 7           | Deployment, monitoring, incidents, reliability, process |

**Total:** 6 Division Heads + 45 Specialists + 11 Council = **62 distinct agent identities** (no overlap between Council, Division Heads, and Specialists).

---

## 10. Agent Ecosystem Requirements

- **Agent identity:** Immutable role definition, division assignment, authority scope, capabilities list.
- **Invocation:** Via CLI (`rose agent <name> <task>`), UI delegation, or Council motion.
- **Context:** Automatic injection of relevant memory, governance rules, task spec.
- **Output:** Structured artifacts (decisions, code, docs, research) — not conversational fluff.
- **Lifecycle:** Spawned per-task or persistent (Division Heads); auto-cleanup on completion.
- **Inter-agent:** Delegation with explicit scope, audit trail, no circular delegation.

---

## 11. Claude Code Runtime Requirements

- **Runtime:** Claude Code CLI only (`claude` command).
- **No MCP:** No Model Context Protocol servers, SDK, or MCP-based communication.
- **No Hermes:** No Hermes Agent integration.
- **Integration pattern:** Subprocess invocation with structured I/O (JSON over stdin/stdout).
- **Session management:** Persistent working directory per agent; shared filesystem for artifacts.
- **Authentication:** Uses Principal's Claude Code auth; no separate credentials.
- **Rate limits:** Respects Anthropic API limits; implements local queuing/backoff.

---

## 12. Data Ownership and Persistence Requirements

| Data Category        | Ownership           | Persistence                       | Retention |
| -------------------- | ------------------- | --------------------------------- | --------- |
| Council decisions    | Principal           | Immutable append-only log         | Permanent |
| Division policies    | Division Head       | Versioned documents               | Permanent |
| Specialist outputs   | Principal           | Artifact store (files + metadata) | Permanent |
| Conversation threads | Principal           | Structured DB (SQLite/Drizzle)    | Permanent |
| Audit logs           | Business-Operations | Immutable append-only log         | Permanent |
| Analytics aggregates | Development         | Materialized views                | 2 years   |
| Ephemeral state (UI) | Local only          | Browser memory                    | Session   |

**Database direction:** SQLite with Drizzle ORM (Phase 2+). Phase 1 uses filesystem + in-memory.

---

## 13. Security and Permission Requirements

- **No secrets in repo:** All credentials via env vars validated by Zod.
- **Local-first:** No external API calls except Anthropic (Claude Code).
- **Audit immutability:** Append-only logs; cryptographic hashing of entries (Phase 2).
- **Principal approval:** Required for external integrations, data export, Council changes.
- **Division isolation:** Specialists cannot access other divisions' memory without approval.
- **Rate limiting:** Per-agent, per-division, global — enforced by Governance Engine.

---

## 14. Responsive and Accessibility Requirements

| Breakpoint  | Range      | Behavior                                              |
| ----------- | ---------- | ----------------------------------------------------- |
| **Mobile**  | ≤767px     | Stacked layout; bottom nav; collapsible panels        |
| **Tablet**  | 768–1023px | Two-column; left rail persistent; touch targets ≥44px |
| **Desktop** | ≥1024px    | Full three-panel; hover states; keyboard shortcuts    |

**Accessibility:** WCAG 2.1 AA minimum. Semantic HTML, ARIA labels, focus management, color contrast ≥4.5:1, reduced motion support.

---

## 15. MVP Scope and Exclusions

### In Scope (Phase 1–3)

- Next.js + MUI application shell
- Health endpoint, env validation, CI/CD
- Council Chamber UI (static → interactive)
- Division office views
- Agent registry and basic conversation
- File-based memory (Phase 1), SQLite/Drizzle (Phase 2)
- Governance workflow engine
- Analytics dashboards
- Full test coverage (unit, integration, E2E)

### Explicitly Out of Scope (MVP)

- Cloud synchronization / multi-device
- Mobile native apps
- Third-party integrations (GitHub, Linear, Slack, etc.)
- Advanced AI features (RAG, fine-tuning, custom models)
- Multi-Principal / team collaboration
- Plugin/extension system
- Voice interface

---

## 16. Future Capabilities (Post-MVP)

- Cloud sync with conflict resolution
- GitHub/GitLab integration for code artifacts
- Linear/Jira sync for task management
- Advanced RAG over organizational memory
- Agent marketplace / community specialists
- Multi-Principal federation
- Voice-first Council sessions
- Compliance reporting (SOC2, ISO27001 artifacts)

---

## 17. Acceptance Criteria

| Criterion | Definition of Done                                                                     |
| --------- | -------------------------------------------------------------------------------------- |
| **AC-1**  | `pnpm dev` starts app on localhost:3000; health endpoint returns 200 with correct JSON |
| **AC-2**  | All unit, integration, E2E tests pass in CI                                            |
| **AC-3**  | TypeScript strict mode passes; ESLint clean; Prettier formatted                        |
| **AC-4**  | Production build succeeds; no bundle size regressions                                  |
| **AC-5**  | Council Chamber renders 11 seats; Division views render 6 offices                      |
| **AC-6**  | Agent registry lists 45+ specialists with roles                                        |
| **AC-7**  | Memory view shows decision log, knowledge base, artifacts                              |
| **AC-8**  | Task delegation flow: create → assign → track → complete                               |
| **AC-9**  | Governance approval queue functions end-to-end                                         |
| **AC-10** | Responsive on mobile, tablet, desktop; WCAG 2.1 AA audit passes                        |

---

## 18. Explicit Assumptions and Unresolved Questions

| #   | Assumption / Question                                          | Status              |
| --- | -------------------------------------------------------------- | ------------------- |
| A1  | Principal runs single Rose instance locally                    | Assumed             |
| A2  | Claude Code CLI available and authenticated                    | Assumed             |
| A3  | Node.js 22+ runtime available                                  | Assumed             |
| Q1  | Exact Council session cadence (weekly vs. sprint-aligned)?     | Unresolved          |
| Q2  | Specialist role definitions — finalize 45 roles?               | Unresolved          |
| Q3  | Artifact storage: local filesystem vs. object store (Phase 2)? | Unresolved          |
| Q4  | Cryptographic audit log implementation details?                | Deferred to Phase 2 |
| Q5  | Cross-division task dependency visualization specifics?        | Deferred to Phase 3 |

---

## 19. Cross-References

- **DESIGN.md** — Visual language, component architecture, interaction patterns
- **docs/architecture/overview.md** — System architecture, domain boundaries
- **docs/architecture/data-model.md** — Entities, relationships, persistence rules
- **docs/architecture/api-contracts.md** — API conventions, validation, versioning
- **docs/vibecoding/CLAUDE.md** — Claude Code project instructions
- **docs/implementation/roadmap.md** — Phase sequencing, milestones

---

_End of PRD. This document is authoritative. Implementation must not diverge without updating this file._
