import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const migrationsDir = path.resolve(process.cwd(), "drizzle");
const openDatabases: Database.Database[] = [];
const temporaryDirectories: string[] = [];

function createTempDirectory(): string {
  const root = path.join(process.cwd(), ".test-db");
  const directory = path.join(root, `migration-${randomUUID()}`);
  mkdirSync(directory, { recursive: true });
  temporaryDirectories.push(directory);
  return directory;
}

function openMigratedDatabase(directory: string, folder = migrationsDir): Database.Database {
  const sqlite = new Database(path.join(directory, "test.db"));
  sqlite.pragma("foreign_keys = ON");
  openDatabases.push(sqlite);
  migrate(drizzle(sqlite), { migrationsFolder: folder });
  return sqlite;
}

/**
 * Apply a single migration SQL file without wrapping it in a transaction.
 * migrate() runs every pending migration inside one BEGIN..COMMIT block, in
 * which PRAGMA foreign_keys is a no-op, so table rebuilds (the only way to
 * add a FOREIGN KEY constraint in SQLite) would cascade-delete rows from
 * referencing tables. Statement-by-statement exec() autocommits, so the
 * pragma takes effect and referenced rows survive the rebuild.
 */
function applyMigrationFile(sqlite: Database.Database, fileName: string): void {
  const sql = readFileSync(path.join(migrationsDir, fileName), "utf8");
  for (const chunk of sql.split("--> statement-breakpoint")) {
    const statement = chunk.trim();
    if (statement.length > 0) sqlite.exec(statement);
  }
}

function recordMigration(sqlite: Database.Database, tag: string, when: number): void {
  const sql = readFileSync(path.join(migrationsDir, `${tag}.sql`), "utf8");
  const hash = createHash("sha256").update(sql).digest("hex");
  sqlite
    .prepare(`INSERT INTO __drizzle_migrations ("hash", "created_at") VALUES (?, ?)`)
    .run(hash, when);
}

afterEach(() => {
  for (const sqlite of openDatabases.splice(0)) {
    if (sqlite.open) sqlite.close();
  }
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("production migration chain", () => {
  it("preserves the council member role CHECK constraint", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    // Seat 99 must exist as a parent row so the failure is the role CHECK, not the seat FK
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (99, 0, 'at-large', 0, 0)`,
      )
      .run();

    expect(() =>
      sqlite
        .prepare(
          `INSERT INTO council_members (id, seat, role, agent_id, term_start, active)
           VALUES ('invalid-role-member', 99, 'invalid-role', 'agent-invalid', 0, 1)`,
        )
        .run(),
    ).toThrow(/CHECK constraint failed/i);
  });

  it("archives evaluations before table rebuilds (0011 creates member_evaluation_history)", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    const tables = sqlite
      .prepare(
        `SELECT name FROM sqlite_master WHERE type='table' AND name='member_evaluation_history'`,
      )
      .all();
    expect(tables.length).toBe(1);
  });
});

describe("legacy column normalization (0015)", () => {
  it("creates snake_case column on fresh database", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    const columns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const columnNames = columns.map((c) => c.name);

    expect(columnNames).toContain("legacy_meetings_attended");
    expect(columnNames).not.toContain("legacyMeetingsAttended");
  });

  it("renames camelCase column on upgrade from 0014", () => {
    // Build a temporary migration folder containing only 0000-0014
    const upgradeDir = createTempDirectory();
    const upgradeMetaDir = path.join(upgradeDir, "meta");
    mkdirSync(upgradeMetaDir, { recursive: true });

    // Copy journal with only entries 0-14 (exclude 0015)
    const journal = JSON.parse(
      readFileSync(path.join(migrationsDir, "meta", "_journal.json"), "utf8"),
    );
    journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= 14);
    writeFileSync(path.join(upgradeMetaDir, "_journal.json"), JSON.stringify(journal, null, 2));

    // Copy SQL files for 0000-0014
    for (let i = 0; i <= 14; i++) {
      const matches = readdirSync(migrationsDir).filter((f: string) =>
        f.startsWith(`${String(i).padStart(4, "0")}_`),
      );
      for (const f of matches) {
        copyFileSync(path.join(migrationsDir, f), path.join(upgradeDir, f));
      }
    }

    // Apply migrations 0000-0014
    const sqlite = openMigratedDatabase(upgradeDir, upgradeDir);

    // Verify camelCase column exists before 0015
    const beforeColumns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const beforeNames = beforeColumns.map((c) => c.name);
    expect(beforeNames).toContain("legacyMeetingsAttended");
    expect(beforeNames).not.toContain("legacy_meetings_attended");

    // Insert prerequisite council member (FK target for member_evaluations)
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();

    // Insert a row with historical data before the rename
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at, legacyMeetingsAttended, legacy_meetings_total, legacy_quality_score)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0, 42, 10, 90)`,
      )
      .run();

    const beforeValue = sqlite
      .prepare(`SELECT legacyMeetingsAttended FROM member_evaluations WHERE id = 'eval-1'`)
      .get() as { legacyMeetingsAttended: number };
    expect(beforeValue.legacyMeetingsAttended).toBe(42);

    // Apply 0015 (the column rename) through the migrator. 0016 is intentionally
    // not applied here: migrate() wraps every pending migration in a single
    // transaction, inside which PRAGMA foreign_keys is a no-op, so 0016's table
    // rebuilds would cascade-delete rows referencing the rebuilt tables.
    const journal15 = JSON.parse(
      readFileSync(path.join(migrationsDir, "meta", "_journal.json"), "utf8"),
    );
    journal15.entries = journal15.entries.filter((e: { idx: number }) => e.idx <= 15);
    writeFileSync(path.join(upgradeMetaDir, "_journal.json"), JSON.stringify(journal15, null, 2));
    copyFileSync(
      path.join(migrationsDir, "0015_normalize_legacy_column.sql"),
      path.join(upgradeDir, "0015_normalize_legacy_column.sql"),
    );

    // Re-apply migrations (only 0015 is new)
    migrate(drizzle(sqlite), { migrationsFolder: upgradeDir });

    // Apply 0016 outside the migrator transaction so PRAGMA foreign_keys = OFF
    // takes effect and the seat/candidate table rebuilds do not cascade-delete
    // referencing rows, then record it in the migration journal table.
    applyMigrationFile(sqlite, "0016_sticky_eddie_brock.sql");
    recordMigration(sqlite, "0016_sticky_eddie_brock", 1796961085567);

    // Verify snake_case column now exists, camelCase does not
    const afterColumns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const afterNames = afterColumns.map((c) => c.name);
    expect(afterNames).toContain("legacy_meetings_attended");
    expect(afterNames).not.toContain("legacyMeetingsAttended");

    // Verify historical value preserved under new column name
    const afterValue = sqlite
      .prepare(`SELECT legacy_meetings_attended FROM member_evaluations WHERE id = 'eval-1'`)
      .get() as { legacy_meetings_attended: number };
    expect(afterValue.legacy_meetings_attended).toBe(42);
  });

  it("preserves historical values through rename on fresh database", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    // Insert prerequisite council member (FK target for member_evaluations)
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();

    // Insert a row with data in the legacy column
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at, legacy_meetings_attended, legacy_meetings_total, legacy_quality_score)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0, 42, 10, 90)`,
      )
      .run();

    const row = sqlite
      .prepare(`SELECT legacy_meetings_attended FROM member_evaluations WHERE id = 'eval-1'`)
      .get() as { legacy_meetings_attended: number };
    expect(row.legacy_meetings_attended).toBe(42);
  });

  it("supports Drizzle select and insert involving the legacy column", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    // Insert prerequisite council member (FK target for member_evaluations)
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();

    // Raw SQL insert to verify the column is writable
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at, legacy_meetings_attended, legacy_meetings_total, legacy_quality_score)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0, 42, 10, 90)`,
      )
      .run();

    // Raw SQL select to verify the column is readable
    const row = sqlite
      .prepare(`SELECT legacy_meetings_attended FROM member_evaluations WHERE id = 'eval-1'`)
      .get() as { legacy_meetings_attended: number };
    expect(row.legacy_meetings_attended).toBe(42);
  });

  it("handles existing snake_case database without duplicate-column failure", () => {
    // "Existing snake_case database" = database that has completed full migration chain
    // (migrations 0000-0015 applied), with data in snake_case legacy columns.
    // Verify the chain is idempotent and preserves data on re-application.
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory); // Applies 0000-0015

    // Insert prerequisite council member and evaluation with snake_case legacy data
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at, legacy_meetings_attended, legacy_meetings_total, legacy_quality_score)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0, 7, 8, 9)`,
      )
      .run();

    // Re-apply full migration chain (should be no-op)
    migrate(drizzle(sqlite), { migrationsFolder: migrationsDir });

    // Verify schema is correct (snake_case only)
    const columns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const columnNames = columns.map((c) => c.name);
    expect(columnNames).toContain("legacy_meetings_attended");
    expect(columnNames).not.toContain("legacyMeetingsAttended");
    expect(columnNames).toContain("legacy_meetings_total");
    expect(columnNames).toContain("legacy_quality_score");

    // Verify original values preserved through re-application
    const row = sqlite
      .prepare(
        `SELECT legacy_meetings_attended, legacy_meetings_total, legacy_quality_score FROM member_evaluations WHERE id = 'eval-1'`,
      )
      .get() as {
      legacy_meetings_attended: number;
      legacy_meetings_total: number;
      legacy_quality_score: number;
    };
    expect(row.legacy_meetings_attended).toBe(7);
    expect(row.legacy_meetings_total).toBe(8);
    expect(row.legacy_quality_score).toBe(9);
  });

  it("completes migration on database with neither legacy column (no invented historical values)", () => {
    // Fresh database that never had legacy columns
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    // Insert prerequisite council member
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();

    // Insert evaluation WITHOUT legacy columns (as if created before they existed)
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0)`,
      )
      .run();

    // Migration should complete without error
    // (Already applied by openMigratedDatabase, but verify final state)
    const columns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const columnNames = columns.map((c) => c.name);
    expect(columnNames).toContain("legacy_meetings_attended");
    expect(columnNames).not.toContain("legacyMeetingsAttended");

    // Historical values should be NULL (not invented)
    const row = sqlite
      .prepare(
        `SELECT legacy_meetings_attended, legacy_meetings_total, legacy_quality_score FROM member_evaluations WHERE id = 'eval-1'`,
      )
      .get() as {
      legacy_meetings_attended: number | null;
      legacy_meetings_total: number | null;
      legacy_quality_score: number | null;
    };
    expect(row.legacy_meetings_attended).toBeNull();
    expect(row.legacy_meetings_total).toBeNull();
    expect(row.legacy_quality_score).toBeNull();
  });

  it("handles existing history table without duplicate archive records", () => {
    // Build database at migration 0010 (before 0011 archives evaluations)
    const upgradeDir = createTempDirectory();
    const upgradeMetaDir = path.join(upgradeDir, "meta");
    mkdirSync(upgradeMetaDir, { recursive: true });

    const journal = JSON.parse(
      readFileSync(path.join(migrationsDir, "meta", "_journal.json"), "utf8"),
    );
    journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= 10);
    writeFileSync(path.join(upgradeMetaDir, "_journal.json"), JSON.stringify(journal, null, 2));

    for (let i = 0; i <= 10; i++) {
      const matches = readdirSync(migrationsDir).filter((f: string) =>
        f.startsWith(`${String(i).padStart(4, "0")}_`),
      );
      for (const f of matches) {
        copyFileSync(path.join(migrationsDir, f), path.join(upgradeDir, f));
      }
    }

    const sqlite = openMigratedDatabase(upgradeDir, upgradeDir);

    // Insert prerequisite council member and evaluation BEFORE 0011 runs
    // Prerequisite: council seat must exist before a member can occupy it (FK)
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO member_evaluations (id, member_id, seat_number, lowest_vote_count, meeting_ids, meetings_excluded, recommendation, evaluated_by, created_at)
         VALUES ('eval-1', 'member-1', 1, 5, '[]', 0, 'retain', 'owner-1', 0)`,
      )
      .run();

    // Apply 0011 (archives evaluation to history table with NULL legacy columns)
    const journal11 = JSON.parse(
      readFileSync(path.join(migrationsDir, "meta", "_journal.json"), "utf8"),
    );
    journal11.entries = journal11.entries.filter((e: { idx: number }) => e.idx <= 11);
    writeFileSync(path.join(upgradeMetaDir, "_journal.json"), JSON.stringify(journal11, null, 2));

    const matches11 = readdirSync(migrationsDir).filter((f: string) => f.startsWith(`0011_`));
    for (const f of matches11) {
      copyFileSync(path.join(migrationsDir, f), path.join(upgradeDir, f));
    }
    migrate(drizzle(sqlite), { migrationsFolder: upgradeDir });

    // Verify history table exists and has the archived evaluation with NULL legacy columns
    const historyBefore = sqlite
      .prepare(
        `SELECT legacyMeetingsAttended, legacy_meetings_total, legacy_quality_score FROM member_evaluation_history WHERE id = 'eval-1'`,
      )
      .get() as {
      legacyMeetingsAttended: number | null;
      legacy_meetings_total: number | null;
      legacy_quality_score: number | null;
    };
    expect(historyBefore.legacyMeetingsAttended).toBeNull();
    expect(historyBefore.legacy_meetings_total).toBeNull();
    expect(historyBefore.legacy_quality_score).toBeNull();

    // Now manually add legacy data to history (simulating 0012's UPDATE step partially done)
    sqlite
      .prepare(
        `UPDATE member_evaluation_history SET legacyMeetingsAttended = 99, legacy_meetings_total = 100, legacy_quality_score = 101 WHERE id = 'eval-1'`,
      )
      .run();

    // Apply remaining migrations (0012-0015)
    const journal15 = JSON.parse(
      readFileSync(path.join(migrationsDir, "meta", "_journal.json"), "utf8"),
    );
    journal15.entries = journal15.entries.filter((e: { idx: number }) => e.idx <= 15);
    writeFileSync(path.join(upgradeMetaDir, "_journal.json"), JSON.stringify(journal15, null, 2));

    for (let i = 12; i <= 15; i++) {
      const matches = readdirSync(migrationsDir).filter((f: string) =>
        f.startsWith(`${String(i).padStart(4, "0")}_`),
      );
      for (const f of matches) {
        copyFileSync(path.join(migrationsDir, f), path.join(upgradeDir, f));
      }
    }

    migrate(drizzle(sqlite), { migrationsFolder: upgradeDir });

    // Apply 0016 outside the migrator transaction so PRAGMA foreign_keys =
    // OFF takes effect and the seat/candidate table rebuilds do not
    // cascade-delete referencing rows, then record it in the journal table.
    applyMigrationFile(sqlite, "0016_sticky_eddie_brock.sql");
    recordMigration(sqlite, "0016_sticky_eddie_brock", 1796961085567);

    // Verify no duplicate records in history
    const historyCount = sqlite
      .prepare(`SELECT COUNT(*) as c FROM member_evaluation_history WHERE id = 'eval-1'`)
      .get() as { c: number };
    expect(historyCount.c).toBe(1);

    // Verify the pre-existing history data is preserved (not overwritten by 0012's UPDATE)
    const historyRow = sqlite
      .prepare(
        `SELECT legacyMeetingsAttended, legacy_meetings_total, legacy_quality_score FROM member_evaluation_history WHERE id = 'eval-1'`,
      )
      .get() as {
      legacyMeetingsAttended: number;
      legacy_meetings_total: number;
      legacy_quality_score: number;
    };
    expect(historyRow.legacyMeetingsAttended).toBe(99);
    expect(historyRow.legacy_meetings_total).toBe(100);
    expect(historyRow.legacy_quality_score).toBe(101);
  });

  it("recovers safely from interrupted migration state (repeated application)", () => {
    const directory = createTempDirectory();
    const sqlite = new Database(path.join(directory, "test.db"));
    sqlite.pragma("foreign_keys = ON");
    openDatabases.push(sqlite);

    // Apply full migration chain
    migrate(drizzle(sqlite), { migrationsFolder: migrationsDir });

    const firstMigrationCount = sqlite
      .prepare(`SELECT COUNT(*) as c FROM __drizzle_migrations`)
      .get() as { c: number };
    expect(firstMigrationCount.c).toBe(17);

    // Verify schema is correct
    const columns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const columnNames = columns.map((c) => c.name);
    expect(columnNames).toContain("legacy_meetings_attended");
    expect(columnNames).not.toContain("legacyMeetingsAttended");

    // Simulate application restart: re-run migrations (should be no-op)
    migrate(drizzle(sqlite), { migrationsFolder: migrationsDir });

    const secondMigrationCount = sqlite
      .prepare(`SELECT COUNT(*) as c FROM __drizzle_migrations`)
      .get() as { c: number };
    expect(secondMigrationCount.c).toBe(17); // No new migration records

    // Schema should remain unchanged
    const columns2 = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
      name: string;
    }>;
    const columnNames2 = columns2.map((c) => c.name);
    expect(columnNames2).toContain("legacy_meetings_attended");
    expect(columnNames2).not.toContain("legacyMeetingsAttended");
  });

  it("survives repeated application startup without migration errors", () => {
    const directory = createTempDirectory();

    // Simulate multiple application startups by running migrations multiple times
    for (let i = 0; i < 3; i++) {
      const sqlite = new Database(path.join(directory, "test.db"));
      sqlite.pragma("foreign_keys = ON");
      openDatabases.push(sqlite);

      migrate(drizzle(sqlite), { migrationsFolder: migrationsDir });

      const migrationCount = sqlite
        .prepare(`SELECT COUNT(*) as c FROM __drizzle_migrations`)
        .get() as { c: number };
      expect(migrationCount.c).toBe(17);

      // Verify schema consistency across restarts
      const columns = sqlite.prepare(`PRAGMA table_info(member_evaluations)`).all() as Array<{
        name: string;
      }>;
      const columnNames = columns.map((c) => c.name);
      expect(columnNames).toContain("legacy_meetings_attended");
      expect(columnNames).not.toContain("legacyMeetingsAttended");

      // Close this connection before next iteration
      sqlite.close();
      openDatabases.pop();
    }
  });
});

describe("execution schema changes (0014)", () => {
  it("adds a nullable text error_type column to executions", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    const columns = sqlite.prepare(`PRAGMA table_info(executions)`).all() as Array<{
      name: string;
      type: string;
    }>;

    const errorType = columns.find((column) => column.name === "error_type");
    expect(errorType).toBeDefined();
    expect((errorType?.type ?? "").toLowerCase()).toBe("text");
  });

  it("creates a partial unique index on executions(member_id, triggering_message_id) for active rows", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);

    const rows = sqlite
      .prepare(
        `SELECT name, sql FROM sqlite_master
         WHERE type = 'index' AND name = 'executions_unique_member_trigger_idx'`,
      )
      .all() as Array<{ name: string; sql: string }>;

    expect(rows).toHaveLength(1);
    expect(rows[0]!.sql).toContain("executions_unique_member_trigger_idx");
    expect(rows[0]!.sql).toContain("member_id");
    expect(rows[0]!.sql).toContain("triggering_message_id");
    expect(rows[0]!.sql.toLowerCase()).toContain("where");
  });

  function seedExecutionFixture(sqlite: Database.Database): void {
    sqlite
      .prepare(
        `INSERT INTO council_seats (seat, is_permanent, role, created_at, updated_at)
         VALUES (1, 1, 'permanent-founder', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO council_members (id, seat, role, agent_id, term_start, active, created_at, updated_at)
         VALUES ('member-1', 1, 'permanent-founder', 'agent-1', 0, 1, 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO conversations (id, type, title, owner_id, status, created_at, updated_at)
         VALUES ('conv-1', 'direct', 'Fixture', 'owner-1', 'active', 0, 0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO messages (id, conversation_id, sender_id, sender_type, content, message_type, created_at, updated_at)
         VALUES ('msg-1', 'conv-1', 'owner-1', 'owner', 'hello', 'text', 0, 0)`,
      )
      .run();
  }

  it("blocks a second active execution for the same member and triggering message", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);
    seedExecutionFixture(sqlite);

    sqlite
      .prepare(
        `INSERT INTO executions (id, conversation_id, member_id, triggering_message_id, status, created_at, updated_at)
         VALUES ('exec-1', 'conv-1', 'member-1', 'msg-1', 'queued', 0, 0)`,
      )
      .run();

    expect(() =>
      sqlite
        .prepare(
          `INSERT INTO executions (id, conversation_id, member_id, triggering_message_id, status, created_at, updated_at)
           VALUES ('exec-2', 'conv-1', 'member-1', 'msg-1', 'running', 0, 0)`,
        )
        .run(),
    ).toThrow(/UNIQUE constraint failed/i);
  });

  it("allows a terminal row plus a new active row for the same member and triggering message (partial index)", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);
    seedExecutionFixture(sqlite);

    // A failed execution is terminal and does not block a retry.
    sqlite
      .prepare(
        `INSERT INTO executions (id, conversation_id, member_id, triggering_message_id, status, error_type, created_at, updated_at)
         VALUES ('exec-terminal', 'conv-1', 'member-1', 'msg-1', 'failed', 'execution', 0, 0)`,
      )
      .run();

    sqlite
      .prepare(
        `INSERT INTO executions (id, conversation_id, member_id, triggering_message_id, status, created_at, updated_at)
         VALUES ('exec-retry', 'conv-1', 'member-1', 'msg-1', 'queued', 0, 0)`,
      )
      .run();

    const count = sqlite
      .prepare(
        `SELECT count(*) AS n FROM executions WHERE member_id = 'member-1' AND triggering_message_id = 'msg-1'`,
      )
      .get() as { n: number };
    expect(count.n).toBe(2);
  });

  it("persists and reads back error_type", () => {
    const directory = createTempDirectory();
    const sqlite = openMigratedDatabase(directory);
    seedExecutionFixture(sqlite);

    sqlite
      .prepare(
        `INSERT INTO executions (id, conversation_id, member_id, triggering_message_id, status, error_type, error_message, created_at, updated_at)
         VALUES ('exec-typed', 'conv-1', 'member-1', 'msg-1', 'failed', 'timeout', 'boom', 0, 0)`,
      )
      .run();

    const row = sqlite
      .prepare(`SELECT error_type FROM executions WHERE id = 'exec-typed'`)
      .get() as { error_type: string | null };
    expect(row.error_type).toBe("timeout");
  });
});
