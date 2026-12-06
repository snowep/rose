# Phase Remediator Handoff

**Status:** In Progress
**Date:** 2026-12-06
**Based on:** Systematic code review report with 12 findings

---

## Current Phase

**Phase 1 — Council & Divisions:** Remediating governance, database, and appointment correctness issues

---

## To-Do List

### Database Migrations (DB-01 to DB-06)

#### DB-01: Migration initialization broken

- [ ] Run drizzle-kit generate:pg
- [ ] Run migrations against empty SQLite
- [ ] Run migrations against existing DB
- [ ] Verify KEB breakpoint consistency

#### DB-02: member_evaluations schema mismatch

- [ ] Create migration merging schema differences (meetings_attended + meetings_total vs lowest_vote_count + meeting_ids)
- [ ] Write migration data migration script
- [ ] Add forward migration
- [ ] Run quality gates

#### DB-03: governance_proposals missing columns

- [ ] Create migration adding target_seat, target_member_id
- [ ] Add migration data fix if needed
- [ ] Run quality gates

#### DB-04: Active membership column inconsistent constraints

- [ ] Create forward migration with NOT NULL constraint
- [ ] Reconcile KEB
- [ ] Run quality gates

#### DB-05: Session conversation foreign key missing

- [ ] Create migration adding FK constraint to conversations
- [ ] Reconcile KEB
- [ ] Run quality gates

#### DB-06: Migration 0006 duplicates 0004

- [ ] Review duplicates
- [ ] Clean up or mark as known
- [ ] Document in notes
- [ ] Run quality gates

---

### Governance Correctness (GOV-01 to GOV-06)

#### GOV-01: Founder approval votes not tied to candidates

- [ ] Read governance-service.ts
- [ ] Add proposalId filter to founder approval logic
- [ ] Run tests

#### GOV-02: Voter type not checked against proposal voter type

- [ ] Read governance-service.ts
- [ ] Add proposal voter type validation
- [ ] Run tests

#### GOV-03: Candidate approval manually granted

- [ ] Read governance-service.ts
- [ ] Enforce 3 founder approvals required
- [ ] Update UI to prevent manual approval
- [ ] Run tests

#### GOV-04: Appointment not atomic

- [ ] Wrap 3 operations in transaction
- [ ] Test rollback scenarios
- [ ] Run tests

#### GOV-05: Missing appointment API endpoint

- [ ] Verify current surface
- [ ] Create route for appointCandidate()
- [ ] Complete appointment in accept-candidate flow
- [ ] Update frontend
- [ ] Run tests

#### GOV-06: Candidate role/seat validation incomplete

- [ ] Read governance-service.ts
- [ ] Enforce at-large seat requirement (5-11)
- [ ] Add canonical seat validation
- [ ] Run tests

---

## Quality Gates

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

---

## Notes

- Process findings sequentially
- Run quality gates after each fix
- Update this file after completing each item
- Use EnterWorktree for isolated fixes
- Commit only after full PR passes all gates
