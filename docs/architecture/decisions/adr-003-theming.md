# ADR-003: Theming — Dark-Only MVP, CSS Variables

## Status

Accepted

## Context

Rose DESIGN.md specifies a dark-first "Council Chamber" aesthetic. Light mode is not required for MVP.

## Decision

- **MVP:** Dark mode only. `palette.mode: "dark"` in theme.
- **Theming engine:** MUI CSS variables (`cssVariables: true`).
- **Light mode:** Deferred to Phase 2+ (ADR tracks future work).

## Alternatives Considered

| Option                         | Verdict                                    |
| ------------------------------ | ------------------------------------------ |
| Light + dark from start        | Unnecessary scope; DESIGN.md is dark-first |
| Manual CSS-in-JS (no CSS vars) | Harder to migrate to light mode later      |
| Tailwind dark: variant         | Not using Tailwind (ADR-002)               |

## Consequences

### Positive

- Simpler theme implementation
- CSS variables ready for light mode toggle later
- Consistent with DESIGN.md art direction

### Negative

- No light mode for users who prefer it (deferred)

### Neutral

- Theme switching infrastructure in place

## Related

- ADR-002 (MUI v6 CSS variables)
- DESIGN.md §2.1, §5 (Color tokens, Theme architecture)
