import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { randomUUID } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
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
