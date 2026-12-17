# Rose — P1-02 Streaming Claude Code Responses

## Status

Implementation merged (P1-02). Remaining open items preserved below.

## Todo

- [x] Audit current adapter and all execution callers
- [x] Design streaming contract and event lifecycle
- [x] Implement adapter streaming (`invokeStreaming`)
- [x] Implement execution event bus (`streaming-execution-events.ts`)
- [x] Integrate streaming into orchestration-executions (`onChunk`)
- [ ] Implement API SSE transport route (`GET /api/council/council/:executionId/stream`)
- [ ] Integrate frontend streaming (`useConversation` + conversation page)
- [x] Add unit tests for adapter streaming (`tests/unit/runtime-adapter-streaming.test.ts`)
- [x] Add integration tests for orchestration streaming (`tests/integration/orchestration-streaming.test.ts`)
- [ ] Add E2E tests for browser streaming (Playwright)
- [x] Run full regression suite (`pnpm test` — all streaming tests pass)
- [ ] Update technical documentation and roadmap (in progress — see R-03 to R-17)
- [ ] Commit and push

## Open Defects (preserved)

- SSE route integration test for authorization, conversation ownership and disconnect handling (item 6 above) — not yet implemented
- Playwright E2E test that sends a message and verifies incremental output in the conversation UI (item 10 above) — not yet implemented
