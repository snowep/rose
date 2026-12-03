# Rose Council Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Local web dashboard where the founder runs round-robin AI council meetings (Claude Code subprocesses as persona members) and grows a markdown second brain.

**Architecture:** Next.js + MUI frontend talks to an Express backend over REST; the backend owns SQLite and spawns `claude -p` per council turn. Meeting reports and persona memories live as committed markdown files (`brain/`, `memory/`); members act inside a restricted-permission sandbox.

**Tech Stack:** Latest stable of each: Next.js 16 (App Router) + MUI v9 + Express 5 + better-sqlite3 + Claude Code CLI (`claude -p --output-format json`).

**Spec:** `docs/superpowers/plans/2026-12-03-rose-council-spec.md`

## Global Constraints
- Local only: Express binds `127.0.0.1:3777`; Next.js dev on `3000` proxying `/api` to 3777.
- No LLM SDKs, no MCP servers — one `claude -p` subprocess call per turn.
- No multi-user auth; single founder.
- Member Write/Edit restricted to `brain/**` and `memory/**` via `config/claude-settings.json`.
- DB access for members only through `server/cli.js` (JSON on stdout).
- Vacant seats render but never speak.
- Next.js 16: avoid SSR/hydration mismatches with MUI — every page is a client component (`'use client'`) fetching from the API after mount; no SSR of MUI content, no emotion SSR cache setup.

## Review Focus
- Vacant seats must never get a turn (test: seeding 11 seats with 4 active → turns only for active).
- `claude -p` failure (non-zero exit / bad JSON / missing `result`) must fail the meeting with a visible error, not hang the round (test: fake claude script that exits 1).
- Concurrent meetings must be rejected — one meeting at a time (test: second start while `running` → 409).
- Member tool escape: `config/claude-settings.json` must deny Write/Edit outside `brain/**`/`memory/**` (manual check step: attempt write to repo root from a test persona turn).
- Report path traversal: meeting topic must never influence `brain_path`; the path is always server-generated (`brain/YYYY-MM-DD-<meeting-id>.md`).

---

### Task 1: Project scaffold + DB schema + persona seed

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `.gitignore`, `.claude/settings.local.json` (project perms)
- Create: `server/db.js`, `server/seed-personas.js`, `data/` (gitignored)
- Create: `config/claude-settings.json`
- Test: `tests/db.test.js`

**Interfaces:**
- Produces: `db = createDb(path)` (better-sqlite3 instance with tables below), `seedPersonas(db, personas)` (insert-or-ignore 4 personas + 7 vacant seat rows in `personas` with `status='vacant'`), exports `SEED_PERSONAS` (the 4 from council-bridge: jobs/abloh/stussy/gdragon with their traits).
- Schema (verbatim): `personas(id TEXT PK, seat INT UNIQUE, name, description, traits, system_prompt, status TEXT CHECK(status IN('active','vacant')), created_at TEXT DEFAULT (datetime('now')))`; `meetings(id TEXT PK, topic TEXT, rounds INT CHECK(rounds BETWEEN 1 AND 2), status TEXT CHECK(status IN('running','done','failed')), error TEXT, brain_path TEXT, created_at TEXT DEFAULT (datetime('now')), finished_at TEXT)`; `turns(id INTEGER PK AUTOINCREMENT, meeting_id TEXT REFERENCES meetings, persona_id TEXT, round INT, content TEXT, created_at TEXT DEFAULT (datetime('now')))`; `decisions(id INTEGER PK AUTOINCREMENT, meeting_id TEXT REFERENCES meetings, decision TEXT, created_at TEXT DEFAULT (datetime('now')))`.
- `config/claude-settings.json`: `{"permissions":{"deny":["Write(//**)", "Edit(//**)"],"allow":["Write(./brain/**)","Write(./memory/**)","Edit(./brain/**)","Edit(./memory/**)","Read(//**)","Glob","Grep","Bash(node:*)"]}}`

- [ ] **Step 1: Write failing test** — `tests/db.test.js`: creates temp DB, asserts `seedPersonas` inserts 11 rows, 4 with `status='active'` (jobs, abloh, stussy, gdragon) and 7 `vacant`; re-running seed is a no-op (still 11).
- [ ] **Step 2: Run** `node --test tests/db.test.js` — expect FAIL (module missing).
- [ ] **Step 3: Implement** `server/db.js` (schema DDL + `createDb`) and `server/seed-personas.js`.
- [ ] **Step 4: Run test** — PASS.
- [ ] **Step 5:** `config/claude-settings.json` per above; `.gitignore` gets `data/`, `node_modules/`, `.next/`.
- [ ] **Step 6: Commit** `feat: scaffold, schema, persona seed`.

### Task 2: Council runner — Claude Code subprocess turn

**Files:**
- Create: `server/runner.js`
- Test: `tests/runner.test.js`

**Interfaces:**
- Consumes: `db` from Task 1.
- Produces: `runTurn({ db, meetingId, persona, topic, transcript, round, binPath }) → { content }` — appends a row to `turns` and returns the member's content. `binPath` defaults to `claude`; tests inject a fake. Prompt template: persona system_prompt + traits, topic, transcript (last ~40 turns), instruction "reply in character, be concise".
- `runMeeting({ db, meetingId, personas, binPath }) → { brainPath }` — loops rounds × active personas (seat order), then one synthesizer turn (`persona_id NULL`), writes `brain/YYYY-MM-DD-<id>.md` (server-generated path, topic never in filename), sets meeting `done`. On any turn error: set `failed`, store error, stop.

- [ ] **Step 1: Failing test** — fake claude script (`tests/fixtures/fake-claude.js`) printing `{"result":"spoken"}`. Test `runMeeting` with 2 active personas, 1 round → 3 turn rows (2 + synthesizer), meeting `done`, brain file exists containing both contents and topic heading.
- [ ] **Step 2: Run** `node --test tests/runner.test.js` — FAIL.
- [ ] **Step 3: Implement** `server/runner.js` (`execFile(binPath, ['-p', prompt, '--output-format','json'], {cwd: repoRoot, maxBuffer: 10*1024*1024})`, parse `.result`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: council runner over claude -p`.

### Task 3: Express API

**Files:**
- Create: `server/api.js`, `server/index.js`
- Test: `tests/api.test.js`

**Interfaces:**
- Consumes: Task 1 `db`, Task 2 `runMeeting` (injected for test).
- Produces: `createApi({ db, runMeeting }) → Express app`. Routes: `GET /api/personas`; `POST /api/meetings {topic, rounds}` → 409 if another meeting `running`, 201 → runs meeting **awaited** (single-user local, no background jobs); `GET /api/meetings`; `GET /api/meetings/:id` (with turns); `POST /api/meetings/:id/decision {decision}`; `GET /api/brain` (list `brain/*.md`); `GET /api/brain/:file` (contents; 400 if path escapes `brain/`); same pair for `/api/memory` over `memory/` + `memory/personas/`.
- `server/index.js` starts app on `127.0.0.1:3777`, runs seed at boot.

- [ ] **Step 1: Failing test** — supertest: personas list returns 11; POST meeting with fake runMeeting returns 201 and meeting `done`; POST second meeting while one `running` (inject fake that flips status) → 409; brain route returns file, rejects `../` escape with 400.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `server/api.js` + `server/index.js`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: express api`.

### Task 4: Markdown second brain — brain + memory files

**Files:**
- Create: `brain/.gitkeep`, `memory/shared.md`, `memory/personas/.gitkeep`
- Create: `server/brain.js`
- Test: `tests/brain.test.js`

**Interfaces:**
- Consumes: `db`.
- Produces: `writeReport(db, meeting, transcript) → path` (heading = topic + date, per-member sections, decision section placeholder), `readMemory(db) → string` (shared.md + each active persona's file, labeled), `appendSharedMemory(text)`, `appendPersonaMemory(personaId, text)`. These feed Task 2's prompt and Task 5's UI.
- Update `server/runner.js`: prompt includes `readMemory` output and instructs the member it may append to `memory/personas/<id>.md` via its own file tools.

- [ ] **Step 1: Failing tests** — writeReport creates file with topic heading + one section per turn; readMemory concatenates labeled sections; append functions append.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `server/brain.js`; wire into runner.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: second brain read/write`.

### Task 5: Frontend — MUI dashboard

**Files:**
- Create: `app/layout.tsx`, `app/page.tsx`, `app/council/page.tsx`, `app/meetings/page.tsx`, `app/meetings/[id]/page.tsx`, `app/brain/page.tsx`, `components/*` (as needed)
- Create: `lib/api.ts` (fetch wrapper to 3777 via next.config rewrites)
- Test: `tests/api.test.js` covers backend; frontend verified by run step.

**Interfaces:**
- Consumes: all Task 3 routes.
- Produces: pages — Council (11 seat cards, vacant greyed), Meetings (list + "New Meeting" dialog: topic textarea, rounds 1–2), Meeting detail (topic, transcript grouped by round, decision form), Brain (file list + viewer, both trees).

- [ ] **Step 1:** `next.config.mjs` rewrites `/api/:path*` → `http://127.0.0.1:3777/api/:path*`.
- [ ] **Step 2:** Implement pages with MUI (dark theme, simple list/detail layouts — follow `app/council` card grid, `app/meetings/[id]` timeline). All pages `'use client'` + data fetched in `useEffect`/react-query after mount — no SSR'd MUI markup, no hydration risk on Next 16.
- [ ] **Step 3: Run** `npm run next:dev` + `node server/index.js`; verify end-to-end manually: create meeting (fake claude on PATH), see transcript, record decision, view report in Brain page.
- [ ] **Step 4: Commit** `feat: mui dashboard`.

### Task 6: Real Claude Code end-to-end + safety check

**Files:**
- Modify: none new; runbook `README.md` section.

**Interfaces:**
- Consumes: everything; `config/claude-settings.json` used via `claude -p --settings config/claude-settings.json`.

- [ ] **Step 1:** Add `--settings config/claude-settings.json` (and `--dangerously-skip-permissions` OFF — keep permission checks) to runner args if not already; confirm in `server/runner.js`.
- [ ] **Step 2:** Manual E2E: real meeting with topic "Introduce the council and propose its operating rules"; confirm each persona replies in character, report lands in `brain/`.
- [ ] **Step 3:** Safety probe: a test persona asked to write `./ESCAPE.md` — confirm denied by settings, no file appears.
- [ ] **Step 4: Commit** `docs: runbook + safety verification`.
