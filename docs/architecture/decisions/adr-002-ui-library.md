# ADR-002: UI Library — Material UI v6

## Status

Accepted

## Context

Rose needs a component library with:

- Comprehensive component set (data display, inputs, navigation, feedback)
- Dark mode theming with CSS variables
- TypeScript support
- Accessibility (WCAG 2.1 AA) out of the box
- React 19 / Next.js 15 compatibility
- Atomic Design composition patterns

## Decision

Use **MUI v6 (Material UI)** with `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`.

## Alternatives Considered

| Option                 | Verdict                                                     |
| ---------------------- | ----------------------------------------------------------- |
| MUI v5                 | Legacy; v6 has CSS variables, better React 19 support       |
| Tailwind + Headless UI | Requires building all components; no built-in accessibility |
| Radix UI + Stitches    | Low-level; high composition burden                          |
| shadcn/ui              | Copy-paste model; no versioned updates; ownership burden    |
| Chakra UI v3           | Beta; smaller ecosystem                                     |

## Consequences

### Positive

- CSS variables enable runtime theme switching (Phase 2+)
- MUI v6 tested with Next.js 15 + React 19
- Comprehensive component coverage reduces custom code
- Built-in RTL, a11y, i18n support

### Negative

- Bundle size (mitigated: tree-shaking, dynamic imports)
- Opinionated styling requires overrides for Rose design system

### Neutral

- Emotion dependency (peer of MUI)

## Related

- ADR-001 (Next.js 15 compatibility)
- ADR-003 (CSS variables theming)
- DESIGN.md §4 (Component strategy)
