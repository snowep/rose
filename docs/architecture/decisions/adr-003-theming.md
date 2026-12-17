# ADR-003: Theming — Dark Default, Optional Light Mode (CSS Variables)

## Status

Accepted

## Context

Rose DESIGN.md specifies a dark-first "Council Chamber" aesthetic. Q26 decision established dark default with optional light mode. Light mode UI is not yet implemented but the theming infrastructure (CSS variables) is ready for it.

## Decision

- **MVP:** Dark mode default. `palette.mode: "dark"` in theme.
- **Light mode:** Optional, deferred to V1-2+. CSS variables infrastructure (`cssVariables: true`) is in place to support light mode without rework.
- **Theming engine:** MUI CSS variables (`cssVariables: true`).
- **Light mode toggle:** Deferred; no UI toggle implemented yet.

## Alternatives Considered

| Option                         | Verdict                                    |
| ------------------------------ | ------------------------------------------ |
| Light + dark from start        | Unnecessary scope; DESIGN.md is dark-first |
| Manual CSS-in-JS (no CSS vars) | Harder to migrate to light mode later      |
| Tailwind dark: variant         | Not using Tailwind (ADR-002)               |

## Consequences

### Positive

- Simpler theme implementation for MVP
- CSS variables ready for light mode toggle later
- Consistent with DESIGN.md art direction
- Dark default matches Q26 decision

### Negative

- No light mode UI for users who prefer it (deferred to V1-2+)
- Light mode not yet implemented; CSS variables alone are not a light mode

### Neutral

- Theme switching infrastructure in place via CSS variables

## Related

- ADR-002 (MUI v9 CSS variables)
- DESIGN.md §2.1, §5 (Color tokens, Theme architecture)
- PRD §14 (Accessibility — high-contrast mode)
