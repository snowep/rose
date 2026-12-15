# ADR-011: Division Domain — Repository-Only Pattern (No Service Layer)

## Status

Accepted

## Context

The Phase 1 roadmap specifies `src/domains/divisions/service.ts`. The current
implementation instead contains:

- `src/domains/divisions/repository.ts` — `DivisionRepository` interface + `InMemoryDivisionRepository`
- `src/domains/divisions/persistentRepository.ts` — `PersistentDivisionRepository`
- `src/domains/divisions/types.ts`

No `service.ts` exists. Before adding one, the repository responsibilities were
reviewed to determine whether a service layer adds value or is redundant.

## Review of Existing Repository Responsibilities

`DivisionRepository` exposes pure data-access operations:

- `getDivisions()`, `getDivisionById(id)`, `upsertDivision(division)`
- `getSpecialists(divisionId?)`, `getSpecialistById(id)`, `upsertSpecialist(specialist)`
- `getRoster(divisionId)`

Consumers (`src/app/divisions/*`, `src/app/api/divisions/*`) call the repository
directly for reads. There is no orchestration, cross-aggregate transaction,
derived state, or business rule in the division domain — the repository is the
entire domain boundary.

By contrast, `CouncilService` (`src/domains/council/service.ts`) wraps the
persistent council repository to add orchestration (session convening, participant
auto-add, vacant-seat derivation, seat-role classification). That logic justifies
a service layer there.

## Decision

Do **not** create a `src/domains/divisions/service.ts`. The division domain
intentionally uses a **repository-only** pattern because it has no business logic
beyond data access; a service layer would be a redundant pass-through.

The roadmap's `src/domains/divisions/service.ts` requirement is reconciled by
treating the repository as the division domain's public API. If orchestration
logic (e.g. cross-division roster balancing, specialist assignment rules) is
added later, introduce a service at that point.

## Consequences

- No new file or abstraction introduced; no redundant indirection.
- Roadmap wording should be read as "division domain entry point" rather than a
  mandatory `service.ts` file.
- `persistentDivisionRepository` exists but is currently unused; divisions pages
  and routes use the in-memory `divisionRepository`. Switching divisions to the
  persistent repository is a separate data-persistence concern, not part of this
  ADR.
