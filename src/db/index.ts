import { env } from "@/lib/env";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { resolveDatabasePath } from "./config";
import * as schema from "./schema";

const dbPath = resolveDatabasePath(env.DATABASE_URL);

// Create the parent directory before opening SQLite; better-sqlite3 does not mkdir.
// Keeps build, tests, and dev working from a fresh checkout without a pre-existing data dir.
mkdirSync(path.dirname(dbPath), { recursive: true });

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
migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });

export type Database = typeof db;
