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
