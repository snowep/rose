# Rose — Data Model

> **Status:** Authoritative. docs/architecture/data-model.md documents the implemented SQLite/Drizzle schema plus planned entities.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. Implemented vs planned

| Category                                                                                                                                                                | Status         | Source of truth                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------- |
| Council members, seats, sessions, conversations, participants, messages, agenda items, proposals, votes, decisions, dissents, candidates, appointment audit, executions | ✅ Implemented | `src/db/schema.ts` + `drizzle/0000–0016`                   |
| Divisions, specialists, tasks, memory (knowledge/artifacts), analytics, governance policies                                                                             | ⏳ Planned     | Types exist in `src/domains/divisions/types.ts`; no tables |

**Do not design the database around the obsolete role model** (`chair`, `division-head` as Council member). The implemented schema uses `role: "permanent-founder" | "at-large"` only.

---

## 2. Implemented schema (src/db/schema.ts)

### 2.1 council_seats

| Column                     | Type                                     | Constraints                          |
| -------------------------- | ---------------------------------------- | ------------------------------------ |
| `seat`                     | integer                                  | PRIMARY KEY (1–11)                   |
| `is_permanent`             | boolean                                  | NOT NULL                             |
| `role`                     | text (`permanent-founder` \| `at-large`) | NOT NULL                             |
| `created_at`, `updated_at` | integer (timestamp ms)                   | NOT NULL, default `unixepoch()*1000` |

### 2.2 council_members

| Column                     | Type                                     | Constraints                                                   |
| -------------------------- | ---------------------------------------- | ------------------------------------------------------------- |
| `id`                       | text                                     | PRIMARY KEY                                                   |
| `seat`                     | integer                                  | NOT NULL, REFERENCES `council_seats(seat)` ON DELETE RESTRICT |
| `role`                     | text (`permanent-founder` \| `at-large`) | NOT NULL, CHECK `role IN (...)`                               |
| `agent_id`                 | text                                     | NOT NULL                                                      |
| `term_start`               | integer (timestamp ms)                   | NOT NULL                                                      |
| `term_end`                 | integer (timestamp ms)                   | nullable                                                      |
| `elected_at`               | integer (timestamp ms)                   | nullable                                                      |
| `active`                   | boolean                                  | DEFAULT true, NOT NULL                                        |
| `created_at`, `updated_at` | integer (timestamp ms)                   | NOT NULL                                                      |

**Indexes:** `council_members_agent_id_idx` (agent_id); `council_members_active_seat_idx` — partial unique index on `seat WHERE active = 1` (one active member per seat; multiple inactive historical records allowed).

### 2.3 conversations

| Column                     | Type                                      | Constraints                |
| -------------------------- | ----------------------------------------- | -------------------------- |
| `id`                       | text                                      | PRIMARY KEY                |
| `type`                     | text (`direct` \| `council-wide`)         | NOT NULL                   |
| `title`                    | text                                      | nullable                   |
| `owner_id`                 | text                                      | NOT NULL                   |
| `status`                   | text (`active` \| `closed` \| `archived`) | DEFAULT `active`, NOT NULL |
| `created_at`, `updated_at` | integer                                   | NOT NULL                   |
| `closed_at`                | integer                                   | nullable                   |

### 2.4 conversation_participants

| Column            | Type                                           | Constraints                                                |
| ----------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| `id`              | text                                           | PRIMARY KEY                                                |
| `conversation_id` | text                                           | NOT NULL, REFERENCES `conversations(id)` ON DELETE CASCADE |
| `actor_type`      | text (`owner` \| `council_member` \| `system`) | NOT NULL                                                   |
| `actor_id`        | text                                           | NOT NULL                                                   |
| `joined_at`       | integer                                        | NOT NULL                                                   |
| `left_at`         | integer                                        | nullable                                                   |

**Purpose:** Attendance history for council sessions. `left_at == NULL` means the participant is currently present/attending. A non-null `left_at` records departure and preserves the row for audit. Unique index on `(conversation_id, actor_type, actor_id)`.

### 2.5 messages

| Column                     | Type                                           | Constraints                                      |
| -------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| `id`                       | text                                           | PRIMARY KEY                                      |
| `conversation_id`          | text                                           | REFERENCES `conversations(id)` ON DELETE CASCADE |
| `sender_id`                | text                                           | NOT NULL                                         |
| `sender_type`              | text (`owner` \| `council_member` \| `system`) | NOT NULL                                         |
| `content`                  | text                                           | NOT NULL                                         |
| `message_type`             | text (`text` \| `system` \| `execution`)       | DEFAULT `text`                                   |
| `metadata`                 | text (JSON)                                    | nullable                                         |
| `reply_to_id`              | text                                           | REFERENCES `messages(id)` ON DELETE SET NULL     |
| `created_at`, `updated_at` | integer                                        | NOT NULL                                         |

### 2.6 executions

| Column                       | Type                                                                   | Constraints                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `id`                         | text                                                                   | PRIMARY KEY                                                                                                        |
| `conversation_id`            | text                                                                   | REFERENCES `conversations(id)` ON DELETE CASCADE                                                                   |
| `member_id`                  | text                                                                   | REFERENCES `council_members(id)` ON DELETE CASCADE                                                                 |
| `triggering_message_id`      | text                                                                   | REFERENCES `messages(id)` ON DELETE CASCADE                                                                        |
| `status`                     | text (`queued` \| `running` \| `completed` \| `failed` \| `cancelled`) | DEFAULT `queued`, NOT NULL                                                                                         |
| `input_context`              | text (JSON)                                                            | nullable                                                                                                           |
| `output_message_id`          | text                                                                   | REFERENCES `messages(id)` ON DELETE SET NULL                                                                       |
| `error_message`              | text                                                                   | nullable                                                                                                           |
| `error_type`                 | text                                                                   | nullable (structured category: unavailable \| auth \| permission \| timeout \| execution \| cancelled \| identity) |
| `started_at`, `completed_at` | integer                                                                | nullable                                                                                                           |
| `duration_ms`                | integer                                                                | nullable                                                                                                           |
| `retry_count`                | integer                                                                | DEFAULT 0, NOT NULL                                                                                                |
| `max_retries`                | integer                                                                | DEFAULT 3, NOT NULL                                                                                                |
| `timeout_ms`                 | integer                                                                | DEFAULT 120000, NOT NULL                                                                                           |
| `created_at`, `updated_at`   | integer                                                                | NOT NULL                                                                                                           |

**Index:** `executions_unique_member_trigger_idx` — partial unique index on `(member_id, triggering_message_id) WHERE status IN ('queued','running')` — prevents duplicate active dispatches; terminal rows may be retried.

### 2.7 council_sessions

| Column                     | Type                                                      | Constraints                                       |
| -------------------------- | --------------------------------------------------------- | ------------------------------------------------- |
| `id`                       | text                                                      | PRIMARY KEY                                       |
| `type`                     | text (`initial-founder-seating` \| `ordinary`)            | DEFAULT `ordinary`, NOT NULL                      |
| `convened_by`              | text (`principal`)                                        | NOT NULL                                          |
| `convened_at`              | integer                                                   | NOT NULL                                          |
| `closed_at`                | integer                                                   | nullable                                          |
| `status`                   | text (`scheduled` \| `active` \| `closed` \| `cancelled`) | DEFAULT `scheduled`, NOT NULL                     |
| `quorum`                   | integer                                                   | DEFAULT 6, NOT NULL                               |
| `quorum_achieved`          | boolean                                                   | DEFAULT false, NOT NULL                           |
| `conversation_id`          | text                                                      | REFERENCES `conversations(id)` ON DELETE SET NULL |
| `created_at`, `updated_at` | integer                                                   | NOT NULL                                          |

### 2.8 agenda_items

| Column                                | Type                                                                  | Constraints                                         |
| ------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------- |
| `id`                                  | text                                                                  | PRIMARY KEY                                         |
| `session_id`                          | text                                                                  | REFERENCES `council_sessions(id)` ON DELETE CASCADE |
| `title`, `description`, `proposer_id` | text                                                                  | NOT NULL                                            |
| `status`                              | text (`pending` \| `discussing` \| `voting` \| `decided` \| `tabled`) | DEFAULT `pending`                                   |
| `order`                               | integer                                                               | NOT NULL                                            |
| `created_at`, `updated_at`            | integer                                                               | NOT NULL                                            |

### 2.9 proposals, votes, decisions, dissents, candidates, appointment_audit

Implemented per `src/db/schema.ts` (lines ~250–586). Constraints: `proposals.session_id` and `proposals.agenda_item_id` reference `council_sessions`/`agenda_items` with ON DELETE CASCADE; `candidates.proposed_seat` references `council_seats.seat` ON DELETE RESTRICT.

---

## 3. Quorum and role semantics (implemented)

- **Council size:** 11 seats (1–4 permanent founders, 5–11 at-large).
- **Roles:** `permanent-founder` (seats 1–4) and `at-large` (seats 5–11). No `chair`, no `division-head` role on Council members. Division Heads are not Council members.
- **Founders are equal:** seat number is positional, not hierarchical.
- **Quorum:**
  - Ordinary session: quorum default `6`, achieved when **6 attending members** (`left_at == NULL`) are present.
  - Initial founder seating session: quorum achieved when **4 attending permanent founders** are present.
- Quorum is computed from actual attendees at completion time, **not** from total participant-list membership.

---

## 4. Migration history

Migrations live in `drizzle/0000–0016.sql` with snapshots in `drizzle/meta/`. Registered in `drizzle/meta/_journal.json`.

| Step | Migration                                      | Purpose                                                                    |
| ---- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| 0000 | `0000_milky_gorgon`                            | Initial schema                                                             |
| 0001 | `0001_lame_forgotten_one`                      | —                                                                          |
| 0002 | `0002_flimsy_thaddeus_ross`                    | Removed `division_id` from council tables; removed members from seats 8–11 |
| 0003 | `0003_actor_model_and_governance`              | Actor model + governance tables                                            |
| 0004 | `0004_lively_lady_vermin`                      | —                                                                          |
| 0005 | `0005_add_active_column`                       | Added `active` to council_members                                          |
| 0006 | `0006_true_james_howlett`                      | Schema reconciliation                                                      |
| 0007 | `0007_remove_global_seat_index`                | —                                                                          |
| 0008 | `0008_create_candidates_and_appointment_audit` | Candidates + appointment audit tables                                      |
| 0009 | `0009_add_session_type_and_conversation_link`  | Session type + conversation link                                           |
| 0010 | `0010_reconcile_schema_drift`                  | Reconcile member_evaluations columns                                       |
| 0011 | `0011_awesome_guardsmen`                       | member_evaluation_history archive                                          |
| 0012 | `0012_tired_gambit`                            | —                                                                          |
| 0013 | `0013_unusual_amazoness`                       | —                                                                          |
| 0014 | `0014_execution_error_type_and_dedup_idx`      | `error_type` column + partial unique index on executions                   |
| 0015 | `0015_normalize_legacy_column`                 | Rename legacy camelCase columns to snake_case                              |
| 0016 | `0016_sticky_eddie_brock`                      | Foreign keys on council_members.seat and candidates.proposed_seat          |

`drizzle-kit generate` produces no new migration (schema is stable). `drizzle/meta/0016_snapshot.json` matches current `src/db/schema.ts`.

---

## 5. Planned entities (not implemented)

The following types exist in source (`src/domains/divisions/types.ts`, etc.) but have **no database tables**:

- Divisions (6) + specialists (45)
- Tasks (full lifecycle)
- Memory entries (knowledge, artifacts)
- Governance policies and approval requests (beyond candidates/appointment audit)
- Analytics snapshots

These are listed as planned; do not treat type definitions or UI scaffolding as proof of implemented persistence.

---

## 6. Cross-References

- **src/db/schema.ts** — implemented schema (single source of truth)
- **drizzle/0000–0016.sql** — migration SQL
- **drizzle/meta/\_journal.json** — migration register
- **docs/architecture/overview.md** §4 (Database boundaries)
- **docs/architecture/api-contracts.md** (API schemas derive from these tables)
- **PRD.md** §12 (Data ownership), §9 (Org structure)

_End of Data Model._
