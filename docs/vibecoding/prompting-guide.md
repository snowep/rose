# Rose — Prompting Guide for Claude Code

> **Status:** Authoritative. docs/vibecoding/prompting-guide.md standardizes task prompts.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Standard Prompt Structure

Every task prompt to Claude Code (or subagent) must include:

```markdown
## Context and Objective

[One paragraph: what we're building and why. Reference PRD.md section.]

## Scope and Exclusions

[What IS in scope. What is EXPLICITLY out of scope.]

## Files and Modules Affected

- Create: [list of new files with paths]
- Modify: [list of existing files with paths]
- Delete: [list if any]

## Implementation Requirements

- [Specific technical requirements from DESIGN.md, coding-standards.md, ADRs]
- [Performance, accessibility, security requirements]
- [Atomic Design layer for UI components]

## Testing Requirements

- Unit tests: [what to test, target coverage]
- Integration tests: [API endpoints, scenarios]
- E2E tests: [user flows]
- Accessibility: [WCAG 2.1 AA checks]

## Completion Report Format

[Required output format — see below]
```

---

## 2. Context and Objective

**Template:**

> Implement [feature] for [PRD section X.Y]. This enables [user capability].
> Design reference: DESIGN.md §[section].
> Architecture reference: docs/architecture/overview.md §[section].

**Example:**

> Implement the Council Chamber organism (11-seat visualization) for PRD §8 / DESIGN §9.1.
> This enables the Principal to convene and observe Council sessions.
> Design reference: DESIGN.md §9.1 (ellipse layout, seat states, Founder approval status).
> Architecture reference: docs/architecture/overview.md §3 (organisms receive data via props).

---

## 3. Scope and Exclusions

**Template:**

### In Scope

- [Specific deliverables]
- [File paths to create/modify]

### Out of Scope

- [Related but deferred work]
- [Explicitly excluded per PRD/ADR]

**Example:**

### In Scope

- `src/components/organisms/CouncilChamber/CouncilChamber.tsx`
- `src/components/organisms/CouncilChamber/index.ts`
- `src/components/organisms/CouncilChamber/types.ts`
- Seat rendering with 5 states (idle, speaking, voting-yes, voting-no, absent)
- Founder approval tools (nomination, evaluation, 3-of-4 vote tracking)

### Out of Scope

- Real-time updates via SSE (Phase 2 — ADR-010)
- Session persistence (Phase 1 uses filesystem)
- Mobile carousel layout (DESIGN §9.1 — tablet/mobile variants deferred)

---

## 4. Files and Modules Affected

**Format:**

| Action | Path                                                         | Purpose             |
| ------ | ------------------------------------------------------------ | ------------------- |
| Create | `src/components/organisms/CouncilChamber/CouncilChamber.tsx` | Main organism       |
| Create | `src/components/organisms/CouncilChamber/index.ts`           | Public export       |
| Create | `src/components/organisms/CouncilChamber/types.ts`           | Props types         |
| Modify | `src/components/molecules/CouncilSeat/CouncilSeat.tsx`       | Reuse seat molecule |

---

## 5. Implementation Requirements

**Reference checklist (from coding-standards.md):**

- [ ] Server Component by default; Client Component only if interactive
- [ ] No MUI imports in organism — use atoms/molecules
- [ ] Theme tokens only (`sx={{ bgcolor: "background.paper" }}`)
- [ ] Props interface with explicit `children?: React.ReactNode`
- [ ] No business logic — data comes via props
- [ ] TypeScript strict mode compliant
- [ ] No `any`, no `@ts-ignore`
- [ ] Accessibility: semantic HTML, ARIA labels, focus management
- [ ] Responsive: works at ≥1024px, 768–1023px, ≤767px

---

## 6. Testing Requirements

| Layer       | Required                                  | Target       |
| ----------- | ----------------------------------------- | ------------ |
| Unit        | Component renders with all seat states    | 100% branch  |
| Unit        | Founder approval tools invoke callbacks   | 100%         |
| Integration | N/A (organism is presentational)          | —            |
| E2E         | Council page loads, 11 seats visible      | 1 scenario   |
| E2E         | Founder approval tools visible, clickable | 1 scenario   |
| A11y        | axe-core passes on Council page           | 0 violations |

---

## 7. Completion Report Format

**Required output at task end:**

```markdown
## Completion Report: [Task Name]

### Files Created/Modified

| Path | Action        | Lines |
| ---- | ------------- | ----- |
| ...  | Create/Modify | N     |

### Tests Added

- `tests/unit/components/organisms/CouncilChamber.test.tsx` — N tests
- `tests/e2e/council-chamber.spec.ts` — N tests

### Quality Gates

- Format: ✅ PASS
- Lint: ✅ PASS
- Typecheck: ✅ PASS
- Unit tests: ✅ PASS (N tests)
- E2E tests: ✅ PASS (N tests)
- Build: ✅ PASS

### Documentation Updated

- [ ] PRD.md — [section]
- [ ] DESIGN.md — [section]
- [ ] ADR — [ADR-XXX if new decision]
- [ ] API contracts — [if API changed]
- [ ] docs/implementation/current-status.md — [updated]

### Known Limitations

- [Any deferred work, technical debt, shortcuts with `shortcut:` comments]

### Next Steps

- [What should happen next, per roadmap]
```

---

## 8. Prompt Examples by Task Type

### 8.1 New Domain Service

```
## Context and Objective
Implement Task domain service per PRD §5.5 / data-model.md §2.6.
Pure business logic for task lifecycle: create, assign, complete, approve.

## Scope
In: src/domains/tasks/service.ts, types.ts, repository.ts
Out: API routes, UI, persistence (Phase 2)

## Implementation
- Pure functions, no side effects
- Repository interface only
- Domain errors as typed classes
- Validation at service boundary

## Testing
Unit: tests/unit/tasks/service.test.ts — ≥90% coverage
```

### 8.2 New API Route

```
## Context and Objective
Implement POST /api/tasks per api-contracts.md §3.5.
Validates input, delegates to Task service, returns standard envelope.

## Scope
In: src/app/api/tasks/route.ts, schemas.ts
Out: GET/PATCH/DELETE (separate tasks)

## Implementation
- Zod schema for request body
- Standard success/error envelopes
- Map domain errors to HTTP codes
- Request ID in meta

## Testing
Integration: tests/integration/tasks/create.test.ts
```

### 8.3 New UI Organism

```
## Context and Objective
Implement DivisionOffice organism per DESIGN.md §9.2.
Shows division header, specialist roster, task board, metrics.

## Scope
In: src/components/organisms/DivisionOffice/
Out: Division-specific molecules (reusable)

## Implementation
- Server Component (fetches data in template)
- Composes AgentCard, TaskRow, MetricCard molecules
- Receives divisionId via props
- Responsive per DESIGN.md §8

## Testing
Unit: tests/unit/components/organisms/DivisionOffice.test.tsx
E2E: tests/e2e/division-office.spec.ts
```

---

## 9. Cross-References

- **docs/vibecoding/CLAUDE.md** — Project instructions
- **docs/vibecoding/coding-standards.md** — Implementation standards
- **docs/vibecoding/agent-workflow.md** — Subagent coordination
- **docs/vibecoding/phase-execution-template.md** — Task planning
- **docs/vibecoding/definition-of-done.md** — Completion criteria

---

_End of Prompting Guide. This document is authoritative for task prompts._
