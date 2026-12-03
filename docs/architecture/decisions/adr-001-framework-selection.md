# ADR-001: Framework Selection — Next.js 15 App Router + React 19 + TypeScript

## Status

Accepted

## Context

Rose requires a modern React framework supporting:

- Server Components for data fetching and SEO
- File-based routing with dynamic segments
- API routes co-located with frontend
- TypeScript strict mode
- React 19 compatibility (current stable)
- Active maintenance and ecosystem

## Decision

Use **Next.js 15 (App Router)** with **React 19** and **TypeScript 5.7+** in strict mode.

## Alternatives Considered

| Option                    | Verdict                                                          |
| ------------------------- | ---------------------------------------------------------------- |
| Next.js 14 (Pages Router) | Deprecated path; no Server Components by default                 |
| Remix                     | Strong but smaller ecosystem; Next.js has better MUI integration |
| Vite + React Router       | No Server Components; manual API setup                           |
| Astro                     | Content-focused; less suited for interactive command center      |

## Consequences

### Positive

- Server Components reduce client bundle; better initial load
- API routes share codebase; no separate backend repo
- React 19 features (Actions, useOptimistic) available
- Excellent TypeScript support; MUI v6 tested against Next 15

### Negative

- App Router learning curve for team
- Frequent Next.js minor releases require maintenance

### Neutral

- Lock-in to Vercel ecosystem (mitigated: self-hostable)

## Related

- ADR-002 (MUI v6 compatibility)
- ADR-008 (Atomic Design fits App Router)
- PRD.md §11 (Claude Code runtime — Next.js runs locally)
