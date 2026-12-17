# ADR-005: Runtime Integration — Claude Code CLI Subprocess (No MCP/Hermes)

## Status

Accepted — Implemented (including SSE streaming)

## Context

Rose agents execute via an AI runtime. Requirements:

- Principal already uses Claude Code CLI
- No additional infrastructure (servers, MCP, separate auth)
- Structured I/O for programmatic control
- Local-first, file-based artifact exchange
- Real-time streaming of execution output to the conversation UI

## Decision

**Direct subprocess invocation of `claude` CLI** via `child_process.spawn`, with both JSON-only invocation (`invoke`) and streaming invocation (`invokeStreaming`).

- No MCP (Model Context Protocol) servers
- No Hermes Agent
- No custom protocol wrappers
- Backend spawns `claude` with structured input; reads stdout/stderr line-by-line for streaming

### Streaming (`invokeStreaming`)

The adapter supports streaming execution output through `invokeStreaming`, which emits chunks via an `onChunk` callback as the subprocess produces stdout. Chunks are numbered with sequential `chunkIndex` values. Terminal state (`isFinal=true`) is delivered when the process exits with code 0. Cancellation via `AbortSignal` terminates the subprocess with `SIGTERM` → grace period → `SIGKILL` fallback.

Streaming state is managed by an in-memory event bus (`src/domains/council/streaming-execution-events.ts`) that buffers chunks per execution, supports replay-after-chunk-index for SSE reconnection, delivers terminal state to late-joining subscribers, and cleans up when no subscribers remain.

SSE transport is exposed via a `GET /api/council/council/:executionId/stream` route (planned; contract in api-contracts.md §15) that reads `Last-Event-ID` for reconnection replay and streams `data:` events to the frontend.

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
- Streaming output delivered incrementally to the conversation UI

### Negative

- Rate limits tied to Principal's Anthropic plan
- Subprocess management complexity (timeouts, cleanup, staged termination)
- In-memory event bus state is lost on server restart (not persisted across restarts)

## Related

- PRD.md §11 (Claude Code runtime requirements)
- docs/architecture/overview.md §4 (Claude Code subprocess adapter)
- docs/architecture/api-contracts.md §15 (SSE streaming contract)
- ADR-004 (SQLite + Drizzle ORM persistence)
