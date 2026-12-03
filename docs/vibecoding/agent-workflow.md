# Rose — Agent Workflow (Subagent Coordination)

> **Status:** Authoritative. docs/vibecoding/agent-workflow.md governs parallel subagent use.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Task Decomposition

### 1.1 When to Decompose

- Task touches **3+ files** across different domains/layers
- Task has **independent sub-tasks** (no shared state, no sequential dependency)
- Task requires **different expertise** (e.g., UI + backend + tests)

### 1.2 Decomposition Template

```markdown
## Task: [Name]

### Sub-tasks:

1. [Sub-task 1] — Files: [list] — Agent: [type] — Depends on: [none/other]
2. [Sub-task 2] — Files: [list] — Agent: [type] — Depends on: [none/other]
3. [Sub-task 3] — Files: [list] — Agent: [type] — Depends on: [1, 2]
```

---

## 2. Planning Before Implementation

**Never spawn subagents without a plan.** Complete this checklist:

- [ ] PRD.md section identified
- [ ] DESIGN.md section identified
- [ ] Relevant ADRs reviewed
- [ ] Affected files listed (create/modify/delete)
- [ ] Dependencies between sub-tasks mapped
- [ ] Test requirements defined per sub-task
- [ ] Phase execution template filled out

---

## 3. Parallel Subagent Coordination

### 3.1 Agent Types and When to Use

| Agent Type                                                | Use For                                              | Not For                            |
| --------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------- |
| **Explore**                                               | Broad file searches, finding patterns, locating code | Reading full files, making changes |
| **Plan**                                                  | Architecture decisions, implementation planning      | Writing code                       |
| **General-purpose**                                       | Research, multi-step tasks, code generation          | Tasks requiring project context    |
| **Specialized** (e.g., Code Reviewer, Security Architect) | Domain-specific review/audit                         | General implementation             |

### 3.2 Spawning Rules

```typescript
// ✅ Good: Independent tasks, clear scope
Agent("Create CouncilChamber organism", {
  prompt:
    "Build CouncilChamber in src/components/organisms/CouncilChamber/ per DESIGN.md §9.1. Files: CouncilChamber.tsx, index.ts, types.ts. Use atoms from @/components/atoms/. No business logic.",
  subagent_type: "general-purpose",
});

Agent("Create Council API routes", {
  prompt:
    "Implement GET/POST /api/council/sessions per api-contracts.md. Files: route.ts, schemas.ts. Use council service from @/domains/council/service. Return standard envelope.",
  subagent_type: "general-purpose",
});

// ❌ Bad: Overlapping files, vague scope
Agent("Do Council stuff", { prompt: "Build council things" });
```

### 3.3 Coordination Protocol

1. **Parent creates todo list** with `TodoWrite` — all sub-tasks tracked
2. **Spawn all independent subagents in one message** — they run in parallel
3. **Wait for all to complete** — do not interleave with other work
4. **Review each result** — verify files created, tests pass, no conflicts
5. **Integrate** — resolve any import/type conflicts
6. **Run full test suite** — `pnpm test && pnpm test:e2e`

---

## 4. File Ownership and Conflict Avoidance

### 4.1 Ownership Rules

| Path Pattern                          | Owner            | Can Modify                   |
| ------------------------------------- | ---------------- | ---------------------------- |
| `src/components/atoms/**`             | Design System    | Anyone (via PR)              |
| `src/components/molecules/**`         | Design System    | Anyone (via PR)              |
| `src/components/organisms/**`         | Feature Team     | Feature team + Design System |
| `src/components/templates/**`         | Architecture     | Architecture + Feature teams |
| `src/components/features/<domain>/**` | Domain Team      | Domain team only             |
| `src/domains/<domain>/**`             | Domain Team      | Domain team only             |
| `src/app/api/<resource>/**`           | Backend Team     | Backend + Domain team        |
| `src/theme/**`                        | Design System    | Design System only           |
| `tests/**`                            | QA / Domain Team | Anyone (add tests)           |

### 4.2 Conflict Prevention

- **Check `git status` before spawning** — ensure clean working tree
- **Assign non-overlapping file sets** to each subagent
- **Use `Grep` to find all imports** before modifying shared types
- **Run `pnpm typecheck` after each integration** — catch conflicts early

---

## 5. Implementation Sequencing

### 5.1 Standard Sequence (Per Feature)

```
1. Domain types (src/domains/<domain>/types.ts)
2. Repository interface (src/domains/<domain>/repository.ts)
3. Service implementation (src/domains/<domain>/service.ts)
4. API schemas (src/app/api/<resource>/schemas.ts)
5. API routes (src/app/api/<resource>/route.ts)
6. In-memory repo impl (tests/fixtures/<domain>-repo.ts)
7. Unit tests (tests/unit/<domain>/)
8. Integration tests (tests/integration/<resource>/)
9. Atoms (if new UI primitives needed)
10. Molecules (compose atoms)
11. Organisms (compose molecules, receive data via props)
12. Templates (Server Components, fetch data, compose organisms)
13. Feature glue (page.tsx, client components)
14. E2E tests (tests/e2e/<flow>.spec.ts)
```

### 5.2 Parallelization Opportunities

- Steps 1–3 (domain) ↔ Steps 9–11 (UI components) — independent
- Steps 4–6 (API) ↔ Steps 9–11 (UI) — independent
- Step 7 (unit tests) can start after step 3
- Step 8 (integration) after step 6
- Step 14 (E2E) after step 13

---

## 6. Integration and Review

### 6.1 Post-Subagent Checklist

- [ ] All created files exist and compile (`pnpm typecheck`)
- [ ] No duplicate exports or conflicting types
- [ ] Imports resolve correctly (`@/` aliases work)
- [ ] Unit tests pass for new domain code
- [ ] Integration tests pass for new API routes
- [ ] No `any` types introduced
- [ ] No `@ts-ignore` added
- [ ] Documentation updated (PRD, DESIGN, ADR, API contracts if changed)

### 6.2 Review Process

1. **Self-review** using `docs/vibecoding/code-review-checklist.md`
2. **Run full CI suite locally** — `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build`
3. **Update `docs/implementation/current-status.md`**
4. **Complete phase execution template**

---

## 7. Blocker Escalation

| Blocker Type              | Action                                                             |
| ------------------------- | ------------------------------------------------------------------ |
| **Type conflict**         | Stop; resolve in parent; re-spawn affected subagents               |
| **Missing dependency**    | Document in `docs/implementation/blockers.md`; wait for resolution |
| **Design ambiguity**      | Escalate to human — reference DESIGN.md section                    |
| **Architecture conflict** | Create ADR; resolve before proceeding                              |
| **Test failure (flaky)**  | Re-run once; if persistent, fix test or mark flaky with reason     |
| **Build failure**         | Fix immediately; do not defer                                      |

---

## 8. Cross-References

- **docs/vibecoding/CLAUDE.md** — Project instructions
- **docs/vibecoding/prompting-guide.md** — Prompt structure
- **docs/vibecoding/phase-execution-template.md** — Task template
- **docs/architecture/decisions/** — ADRs for architectural blockers

---

_End of Agent Workflow. This document is authoritative for subagent coordination._
