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
  // Apply migrations with foreign keys disabled: several migrations rebuild
  // tables (SQLite cannot add constraints to existing columns in place), and
  // the migrator wraps everything in one transaction where
  // PRAGMA foreign_keys cannot be changed. Keeping it enabled would make
  // DROP TABLE cascade-delete rows from every table referencing the rebuilt
  // table. Re-enable enforcement once the schema is migrated.
  sqlite.pragma("foreign_keys = OFF");
  migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
  sqlite.pragma("foreign_keys = ON");

  // Verify foreign key integrity after migrations complete.
  // Fail fast if any violations exist (e.g., orphaned references from
  // historical data or migration defects).
  const fkCheck = sqlite.pragma("foreign_key_check");
  if (fkCheck && Array.isArray(fkCheck) && fkCheck.length > 0) {
    const details = fkCheck
      .map(
        (row: { table: string; rowid: number; parent: string; fkid: number }) =>
          `table=${row.table}, rowid=${row.rowid}, parent=${row.parent}, fkid=${row.fkid}`,
      )
      .join("; ");
    throw new Error(`Foreign key integrity check failed after migrations: ${details}`);
  }
}

export type Database = typeof db;
