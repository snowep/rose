import { env } from "@/lib/env";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { resolveDatabasePath } from "./config";
import * as schema from "./schema";

// In test mode, use isolated temp databases per test file/worker.
// This prevents race conditions when tests run in parallel.
const isTest = process.env.VITEST === "true";
// Skip migrations during Next.js production build (no database available)
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

let dbPath: string;

if (isTest) {
  // Create a unique database file per test worker
  const testDbDir = path.join(process.cwd(), ".test-db");
  mkdirSync(testDbDir, { recursive: true });

  const workerId = process.env.VITEST_WORKER_ID || "worker";
  // Use worker ID for isolation (parallel workers each get their own DB)
  dbPath = path.join(testDbDir, `worker-${workerId}.db`);
} else {
  dbPath = resolveDatabasePath(env.DATABASE_URL);
  // Create the parent directory before opening SQLite; better-sqlite3 does not mkdir.
  // Keeps build, tests, and dev working from a fresh checkout without a pre-existing data dir.
  mkdirSync(path.dirname(dbPath), { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("synchronous = NORMAL");
sqlite.pragma("temp_store = MEMORY");
sqlite.pragma("cache_size = -32768");

export const db = drizzle(sqlite, { schema });

// Apply migrations on first open. Drizzle tracks applied migrations in
// __drizzle_migrations, so this is a no-op after the first run.
// Migrations folder ships with the repo; resolve relative to project root.
// Skip during Next.js build phase - database not available at build time.
if (!isBuild) {
  // Guarded migration: prevent 0015 from failing on databases that already
  // have the snake_case column. Check the schema before running migrations.
  const columns = sqlite.prepare("PRAGMA table_info(member_evaluations)").all() as Array<{
    name: string;
  }>;

  const hasSnakeCase = columns.some((c) => c.name === "legacy_meetings_attended");
  const hasCamelCase = columns.some((c) => c.name === "legacyMeetingsAttended");

  if (hasSnakeCase && !hasCamelCase) {
    // Snake-case column already exists from a previous partial migration.
    // Mark migration 0015 as already applied so drizzle-orm's migrate skips it.
    // The migrator compares created_at >= folderMillis to determine if a
    // migration is pending; inserting with the migration's folderMillis as
    // created_at will cause it to be skipped on subsequent runs.
    const FOLDER_MILLIS_0015 = 1796687932538;
    db.$client
      .prepare(
        "INSERT OR IGNORE INTO __drizzle_migrations (id, hash, created_at) VALUES (15, 'dummy-hash-0015', ?)",
      )
      .run(FOLDER_MILLIS_0015);
  }

  migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
}

export type Database = typeof db;
