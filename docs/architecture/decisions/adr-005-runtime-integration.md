# ADR-005: Runtime Integration — Claude Code CLI Subprocess (No MCP/Hermes)

## Status

Accepted

## Context

Rose agents execute via an AI runtime. Requirements:

- Principal already uses Claude Code CLI
- No additional infrastructure (servers, MCP, separate auth)
- Structured I/O for programmatic control
- Local-first, file-based artifact exchange

## Decision

**Direct subprocess invocation of `claude` CLI** with JSON-over-stdin/stdout protocol.

- No MCP (Model Context Protocol) servers
- No Hermes Agent
- No custom protocol wrappers
- Backend spawns `claude` with structured input; reads JSON output

## Alternatives Considered

| Option                       | Verdict                                                        |
| ---------------------------- | -------------------------------------------------------------- |
| MCP Server                   | Adds infrastructure; Principal doesn't use it                  |
| Hermes Agent                 | Separate runtime; not requested                                |
| Anthropic SDK (Messages API) | Requires API key; bypasses Principal's Claude Code auth/limits |
| Custom WebSocket protocol    | Over-engineering for local subprocess                          |

## Consequences

### Positive

- Zero additional credentials or services
- Uses Principal's existing Claude Code subscription
- File-based artifacts work naturally with CLI working directory
- Simple debugging: run same command manually

### Negative

- Rate limits tied to Principal's Anthropic plan
- No streaming in MVP (JSON only)
- Subprocess management complexity (timeouts, cleanup)

### Neutral

- Phase 2+ may add MCP for tool exposure (not agent orchestration)

## Related

- PRD.md §11 (Claude Code runtime requirements)
- docs/architecture/overview.md §5 (Integration boundary)
- ADR-004 (File artifacts in Phase 1)
