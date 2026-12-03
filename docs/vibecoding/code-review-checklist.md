# Rose — Code Review Checklist

> **Status:** Authoritative. docs/vibecoding/code-review-checklist.md for self-review before completion.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Correctness

- [ ] Implementation matches PRD.md requirements for this feature
- [ ] Implementation matches DESIGN.md specifications (visuals, interactions, responsive)
- [ ] All acceptance criteria from PRD.md §17 satisfied
- [ ] Edge cases handled (empty states, errors, loading, permissions)
- [ ] No logic bugs in domain services (trace through happy + error paths)
- [ ] API contracts honored (request/response shapes, status codes, error codes)

---

## 2. Architecture

- [ ] Domain boundaries respected (no cross-domain imports in services)
- [ ] Repository interfaces used (no direct DB in services)
- [ ] Server Components by default; Client Components only for interactivity
- [ ] Atomic Design layer correct (atom/molecule/organism/template/feature)
- [ ] No business logic in presentation components
- [ ] State management follows ADR-009 (URL state + local only)
- [ ] No global client state (Context, Redux, Zustand for data)

---

## 3. Reusability

- [ ] MUI wrapped in atoms — features never import MUI directly
- [ ] Theme tokens used exclusively — no hardcoded colors, spacing, typography
- [ ] Types defined in domain — API infers from Zod, UI imports from domain
- [ ] Validation defined once (Zod in API route) — service assumes valid input
- [ ] Component props are reusable (not page-specific)

---

## 4. Security

- [ ] No secrets in code (env vars only, validated by Zod)
- [ ] No external API calls except `claude` subprocess
- [ ] Input validation at API boundary (Zod schemas)
- [ ] Error responses don't leak internals (stack traces, file paths)
- [ ] Division isolation enforced in service layer
- [ ] Audit log append-only (governance service only writer)

---

## 5. Performance

- [ ] No unnecessary re-renders (React.memo where appropriate)
- [ ] Dynamic imports for heavy organisms (CouncilChamber, DivisionOffice)
- [ ] Images optimized (next/image, proper sizing)
- [ ] Bundle size impact assessed (no new heavy dependencies)
- [ ] API responses paginated (list endpoints)
- [ ] Database queries indexed (Phase 2 — Drizzle schema)

---

## 6. Accessibility

- [ ] Semantic HTML (nav, main, section, article, aside, heading hierarchy)
- [ ] ARIA labels on icon buttons, interactive elements
- [ ] Focus visible (2px primary, 2px offset) — never `outline: none`
- [ ] Color contrast ≥4.5:1 text, ≥3:1 UI elements
- [ ] Keyboard operable (Tab, Enter, Esc, arrows)
- [ ] Focus trap in modals/drawers
- [ ] Reduced motion respected (`@media (prefers-reduced-motion)`)
- [ ] axe-core passes (0 violations WCAG 2.1 AA)
- [ ] Screen reader tested (NVDA/VoiceOver)

---

## 7. Test Coverage

- [ ] Unit tests for all new domain service functions (≥90%)
- [ ] Unit tests for new atoms/molecules (rendering, props, callbacks)
- [ ] Integration tests for new API routes (success + error cases)
- [ ] E2E tests for new user flows (critical path)
- [ ] Accessibility tests in E2E (axe-core injection)
- [ ] Responsive tests (mobile, tablet, desktop viewports)
- [ ] No console errors in E2E runs
- [ ] Coverage thresholds met (configured in vitest.config.ts)

---

## 8. Documentation

- [ ] PRD.md updated if requirements changed
- [ ] DESIGN.md updated if UI/UX changed
- [ ] ADR created if architectural decision made
- [ ] API contracts updated if endpoints changed
- [ ] docs/implementation/current-status.md updated
- [ ] Code comments for non-obvious logic (why, not what)
- [ ] `shortcut:` comments for known limits with upgrade triggers

---

## 9. Regression Risks

- [ ] Existing tests still pass (run full suite)
- [ ] No breaking changes to public APIs (types, endpoints, component props)
- [ ] No deleted exports without migration
- [ ] Environment validation still passes
- [ ] Health endpoint still returns correct structure
- [ ] Build succeeds (`pnpm build`)
- [ ] No TypeScript errors (`pnpm typecheck`)
- [ ] No ESLint errors (`pnpm lint`)
- [ ] No Prettier violations (`pnpm format:check`)

---

## 10. Quick Commands

```bash
# Run all quality gates (must pass before claiming done)
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && pnpm build

# Individual checks
pnpm format:check    # Prettier
pnpm lint            # ESLint
pnpm typecheck       # tsc --noEmit
pnpm test            # Vitest unit + integration
pnpm test:e2e        # Playwright E2E
pnpm build           # Next.js production build
```

---

## 11. Cross-References

- **docs/vibecoding/CLAUDE.md** — Project instructions
- **docs/vibecoding/coding-standards.md** — Implementation standards
- **docs/vibecoding/testing-guide.md** — Test requirements
- **docs/vibecoding/definition-of-done.md** — Completion criteria
- **PRD.md** §17 — Acceptance criteria
- **DESIGN.md** §16 — Design acceptance criteria

---

_End of Code Review Checklist. Use this before every completion claim._
