# Rose — Documentation Index

> **Status:** Authoritative index. All paths relative to repository root.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## Document Authority Hierarchy

| Tier            | Documents                                              | Authority                                    |
| --------------- | ------------------------------------------------------ | -------------------------------------------- |
| **1 (Highest)** | `PRD.md`, `DESIGN.md`, `CLAUDE.md`                     | Product, Design, Runtime instructions        |
| **2**           | `docs/architecture/`                                   | Technical architecture, decisions, data, API |
| **3**           | `docs/vibecoding/`                                     | AI-assisted development workflow             |
| **4**           | `docs/implementation/`                                 | Roadmap, status, blockers                    |
| **5**           | `docs/development/`, `docs/security/`, `docs/testing/` | Operations, security, testing                |

**Rule:** Higher tier overrides lower. Cross-reference, don't duplicate.

---

## Complete Document Inventory

### Root (Tier 1)

| File                                         | Purpose                                                                         | Status           |
| -------------------------------------------- | ------------------------------------------------------------------------------- | ---------------- |
| `PRD.md`                                     | Product requirements — vision, requirements, 111-question requirements baseline | ✅ Authoritative |
| `DESIGN.md`                                  | UI/UX specification — visual language, components, interactions                 | ✅ Authoritative |
| `CLAUDE.md`                                  | Primary Claude Code entry point                                                 | ✅ Authoritative |
| `docs/requirements/requirements-baseline.md` | Canonical 111-question requirements baseline (REQ-001–REQ-111)                  | ✅ Authoritative |

### Architecture (Tier 2)

| File                                                         | Purpose                                                       | Status           |
| ------------------------------------------------------------ | ------------------------------------------------------------- | ---------------- |
| `docs/architecture/overview.md`                              | System boundaries, domains, runtime integration, testing arch | ✅ Authoritative |
| `docs/architecture/decisions/README.md`                      | ADR index and template                                        | ✅ Authoritative |
| `docs/architecture/decisions/adr-001-framework-selection.md` | Next.js 15 + React 19 + TS                                    | ✅ Accepted      |
| `docs/architecture/decisions/adr-002-ui-library.md`          | MUI v9                                                        | ✅ Accepted      |
| `docs/architecture/decisions/adr-003-theming.md`             | Dark default, optional light mode, CSS variables              | ✅ Accepted      |
| `docs/architecture/decisions/adr-004-database-direction.md`  | SQLite + Drizzle (Implemented)                                | ✅ Accepted      |
| `docs/architecture/decisions/adr-005-runtime-integration.md` | Claude Code subprocess only                                   | ✅ Accepted      |
| `docs/architecture/decisions/adr-006-testing-strategy.md`    | Vitest + Playwright + axe-core                                | ✅ Accepted      |
| `docs/architecture/decisions/adr-007-ci-cd.md`               | GitHub Actions, Node 24, pnpm                                 | ✅ Accepted      |
| `docs/architecture/decisions/adr-008-atomic-design.md`       | Atomic Design component architecture                          | ✅ Accepted      |
| `docs/architecture/decisions/adr-009-state-management.md`    | Server Components + URL state                                 | ✅ Accepted      |
| `docs/architecture/decisions/adr-010-api-design.md`          | RESTful, Zod, standard envelopes                              | ✅ Accepted      |
| `docs/architecture/data-model.md`                            | Entities, relationships, ownership, SQLite/Drizzle schema     | ✅ Authoritative |
| `docs/architecture/api-contracts.md`                         | API conventions, endpoints, validation, versioning            | ✅ Authoritative |

### Vibecoding Workflow (Tier 3)

| File                                            | Purpose                            | Status           |
| ----------------------------------------------- | ---------------------------------- | ---------------- |
| `docs/vibecoding/README.md`                     | Workflow overview, document map    | ✅ Authoritative |
| `docs/vibecoding/CLAUDE.md`                     | Detailed project instructions      | ✅ Authoritative |
| `docs/vibecoding/coding-standards.md`           | TS/React/MUI/Backend/DB standards  | ✅ Authoritative |
| `docs/vibecoding/agent-workflow.md`             | Subagent coordination              | ✅ Authoritative |
| `docs/vibecoding/prompting-guide.md`            | Standard prompt structure          | ✅ Authoritative |
| `docs/vibecoding/testing-guide.md`              | Unit/Integration/E2E/A11y patterns | ✅ Authoritative |
| `docs/vibecoding/code-review-checklist.md`      | Pre-completion self-review         | ✅ Authoritative |
| `docs/vibecoding/definition-of-done.md`         | Completion criteria                | ✅ Authoritative |
| `docs/vibecoding/bug-and-blocker-management.md` | Bug classification, resolution     | ✅ Authoritative |
| `docs/vibecoding/phase-execution-template.md`   | Task planning template             | ✅ Authoritative |

### Implementation (Tier 4)

| File                                    | Purpose                         | Status           |
| --------------------------------------- | ------------------------------- | ---------------- |
| `docs/implementation/roadmap.md`        | Phase sequencing, milestones    | ✅ Authoritative |
| `docs/implementation/current-status.md` | Live status (updated per phase) | ✅ Live          |
| `docs/implementation/blockers.md`       | Active/resolved blockers        | ✅ Live          |

### Development (Tier 5)

| File                                        | Purpose                          | Status           |
| ------------------------------------------- | -------------------------------- | ---------------- |
| `docs/development/quality-gates.md`         | Local + CI quality gates         | ✅ Authoritative |
| `docs/development/environment-setup.md`     | Onboarding, prerequisites        | ✅ Authoritative |
| `docs/development/commands.md`              | All pnpm/Playwright/Git commands | ✅ Authoritative |
| `docs/development/contribution-workflow.md` | PR process, commit conventions   | ✅ Authoritative |
| `docs/development/git-workflow.md`          | Branching, history management    | ✅ Authoritative |

### Security (Tier 5)

| File                                 | Purpose                                 | Status           |
| ------------------------------------ | --------------------------------------- | ---------------- |
| `docs/security/security-model.md`    | Threat model, boundaries, audit logging | ✅ Authoritative |
| `docs/security/permissions-model.md` | RBAC matrix, approval workflows         | ✅ Authoritative |

### Testing (Tier 5)

| File                            | Purpose                           | Status           |
| ------------------------------- | --------------------------------- | ---------------- |
| `docs/testing/test-strategy.md` | Overall test approach, layers, CI | ✅ Authoritative |

---

## Maintenance Rules

1. **Update on every change** — If implementation changes a documented contract, update the doc
2. **Version bump** — Increment version in frontmatter on every edit
3. **Cross-reference** — Link to related docs; never duplicate content
4. **Label status** — Proposed / Implemented / Verified / Deferred
5. **No silent divergence** — Implementation ≠ documentation is a bug

---

## Document Ownership

| Area           | Owner         | Review Cadence |
| -------------- | ------------- | -------------- |
| PRD.md         | Principal     | Per feature    |
| DESIGN.md      | Design System | Per UI change  |
| Architecture   | Architecture  | Per ADR        |
| Vibecoding     | Process Owner | Quarterly      |
| Implementation | PM/Lead       | Per phase      |
| Development    | Dev Team      | Per release    |
| Security       | Security      | Per audit      |
| Testing        | QA            | Per release    |

---

## Quick Navigation

- **New session start:** Read `CLAUDE.md` → `docs/vibecoding/CLAUDE.md` → `docs/implementation/current-status.md`
- **Before coding:** Read PRD section + DESIGN section + relevant ADRs + `coding-standards.md`
- **After coding:** Run quality gates → update `current-status.md` → update affected docs
- **Blocked:** Check `blockers.md` → follow `bug-and-blocker-management.md`
- **Reviewing:** Use `code-review-checklist.md` + `definition-of-done.md`

---

_End of Documentation Index. This document is authoritative for documentation structure._
