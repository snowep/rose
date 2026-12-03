# ADR-009: State Management — Server Components + URL State, Minimal Client State

## Status

Accepted

## Context

Rose frontend state includes:

- Server data (Council sessions, tasks, agents, decisions)
- UI state (panel visibility, filters, form inputs)
- Navigation state (current route, search params)

## Decision

| State Type        | Strategy                                                                     |
| ----------------- | ---------------------------------------------------------------------------- |
| **Server data**   | React Server Components — fetch in templates, pass to organisms              |
| **Navigation**    | URL search params (`useSearchParams`, `useRouter`) — shareable, bookmarkable |
| **Client UI**     | `useState` / `useReducer` in Client Components — scoped to single organism   |
| **Global client** | **None** — no Context, Redux, Zustand, Jotai for MVP                         |

**No client-side data cache** — Server Components re-fetch on navigation (acceptable for local app).

## Alternatives Considered

| Option                   | Verdict                                                     |
| ------------------------ | ----------------------------------------------------------- |
| TanStack Query / SWR     | Adds client cache complexity; Server Components simpler     |
| Redux / Zustand          | Global client state not needed; introduces hydration issues |
| URL state for everything | Server data too large for URLs                              |

## Consequences

### Positive

- Simpler mental model: server data = server, UI state = local
- No hydration mismatches
- URLs represent full app state (shareable Council session, filtered task board)

### Negative

- No optimistic updates (Phase 2: React 19 Actions)
- Re-fetch on back/forward (mitigated: Next.js caching)

### Neutral

- Forms use native `<form action>` + React 19 Actions (Phase 2)

## Related

- ADR-001 (Next.js App Router — Server Components default)
- ADR-008 (Atomic Design — Templates fetch, Organisms receive props)
- DESIGN.md §7 (Navigation — deep linking requirement)
