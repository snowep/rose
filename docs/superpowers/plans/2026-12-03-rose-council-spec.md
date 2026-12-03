# Rose — Personal Council Spec

## Mission
A local web dashboard where the Founder runs AI council meetings. 11 persona seats
(currently 4 filled: Steve Jobs, Virgil Abloh, Shawn Stüssy, G-Dragon — 7 vacant until
after the first meeting). Council members are Claude Code instances driven as
subprocesses — no SDK, no MCP. The model backend is the Founder's existing FreeLLMAPI
config inside Claude Code; Rose never touches model keys.

## Actors
- **Founder** (sole user): creates meetings with a topic prompt, reads reports,
  records the final decision. Only human.
- **Council member** (up to 11): receives the topic + transcript + memories, speaks one
  turn per round. May **act**: read the repo, consult the council database via a CLI,
  write notes into `memory/`, write reports into `brain/`.
- **Synthesizer**: one extra turn after the last round; its output is saved as the
  meeting report in `brain/`.

## Meeting shape
Round-robin. Founder sets topic + rounds (1–2, default 1). Each round, every active
persona speaks once in seat order. One synthesizer turn closes the meeting.
Phased debate is out of scope for v1; schema keeps room for it via `turns.round`.

## Second brain
- `brain/` — meeting reports and decision records, markdown, committed to git.
- `memory/` — `memory/shared.md` (whole council) + `memory/personas/<id>.md` (per
  persona). Markdown, committed to git. Members read them via prompt injection and may
  append via their own tools.

## Member capabilities ("act")
Via Claude Code headless (`claude -p`): Read/Glob/Grep the repo, Bash restricted to
`node` CLI calls, Write/Edit allowed **only** under `brain/**` and `memory/**`
(enforced by a permissions settings file). DB access through `server/cli.js`
(decisions, memories, meetings, turns read commands, JSON stdout).

## Constraints
- Local only: backend binds 127.0.0.1:3777, web on 3000.
- Stack: latest stable — Next.js 16 + MUI v9. All pages are client components fetching after mount; no SSR of MUI markup (avoids hydration mismatches).
- No LLM SDKs, no MCP servers. One `claude -p` call per turn.
- No multi-user auth. Single founder.
- Out of scope v1: phased debate, chair LLM, vacant-seat selection flow, deployment,
  member-initiated meetings.

## Data model (SQLite, `data/council.db`)
- `personas(id TEXT PK, seat INT UNIQUE 1..11, name, description, traits, system_prompt, status 'active', created_at)`
- `meetings(id TEXT PK uuid, topic, rounds INT 1..2, status 'running'|'done'|'failed', error, brain_path, created_at, finished_at)`
- `turns(id PK, meeting_id FK, persona_id NULL=synthesizer, round, content, created_at)`
- `decisions(id PK, meeting_id FK, decision, created_at)`
