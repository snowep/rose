# ADR-008: Component Architecture — Atomic Design

## Status

Accepted

## Context

Rose frontend needs a scalable, maintainable component structure that:

- Enforces separation of concerns (presentation vs. logic)
- Enables reuse across features
- Maps to DESIGN.md component strategy
- Works with Next.js App Router (Server/Client Components)

## Decision

**Atomic Design** with five layers in `src/components/`:

| Layer         | Purpose                                       | Examples                                       |
| ------------- | --------------------------------------------- | ---------------------------------------------- |
| **Atoms**     | Single-responsibility UI primitives           | Button, Typography, Badge, Avatar, Icon        |
| **Molecules** | Composed atoms; local UI state only           | AgentCard, TaskRow, DecisionBadge, CouncilSeat |
| **Organisms** | Substantial sections; receive data via props  | CouncilChamber, DivisionOffice, TaskBoard      |
| **Templates** | Page layouts; handle URL state, data fetching | ThreePanelLayout, TwoPanelLayout               |
| **Features**  | Page-specific glue; not exported              | council/, divisions/, memory/, tasks/          |

**Rules:**

- Atoms/molecules: pure presentational, no data fetching, no side effects.
- Organisms: receive data via props; may have client-state (filters, open/closed).
- Templates: Server Components; compose organisms; fetch data.
- Features: non-reusable page compositions.

## Alternatives Considered

| Option                                              | Verdict                                                     |
| --------------------------------------------------- | ----------------------------------------------------------- |
| Flat components/                                    | No hierarchy; reuse unclear                                 |
| Page-centric (no shared atoms)                      | Duplication; inconsistent UI                                |
| Domain-driven folders (features/council/components) | Scatters shared primitives; harder to enforce design system |

## Consequences

### Positive

- Clear ownership: design system team owns atoms/molecules; feature teams own organisms+
- DESIGN.md maps directly to component structure
- Easy to audit: "Is this an atom?" → check `src/components/atoms/`

### Negative

- More directories; import paths slightly longer (mitigated: `@/` alias)

### Neutral

- MUI components used as atom bases (wrapped, not used directly in features)

## Related

- DESIGN.md §6 (Component architecture)
- ADR-001 (Next.js App Router — Templates as Server Components)
- docs/vibecoding/coding-standards.md (Enforcement rules)
