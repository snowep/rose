import Database from "better-sqlite3";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs, { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

// Test database path - isolated from development data
const TEST_DB_DIR = path.join(process.cwd(), ".test-db");
const TEST_DB_PATH = path.join(TEST_DB_DIR, "e2e.db").replace(/\\/g, "/");

/**
 * Creates a fresh test database with migrations applied and seeded.
 * Fails fast on any migration or seed error.
 */
function initializeTestDatabase(): void {
  // Create directory first (drizzle-kit won't do this on Windows)
  mkdirSync(TEST_DB_DIR, { recursive: true });

  // Remove existing test DB and associated WAL/SHM files for clean state
  // Retry on Windows due to potential file locks from previous processes
  const maxRetries = 5;
  const retryDelay = 200;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (existsSync(TEST_DB_PATH)) {
        rmSync(TEST_DB_PATH, { force: true });
      }
      // Remove SQLite WAL (write-ahead log) file
      if (existsSync(TEST_DB_PATH + "-wal")) {
        rmSync(TEST_DB_PATH + "-wal", { force: true });
      }
      // Remove SQLite SHM (shared memory) file
      if (existsSync(TEST_DB_PATH + "-shm")) {
        rmSync(TEST_DB_PATH + "-shm", { force: true });
      }
      break; // Success
    } catch (err) {
      if (attempt === maxRetries) throw err;
      // Wait before retry
      execSync(`powershell -command "Start-Sleep -Milliseconds ${retryDelay}"`);
    }
  }

  // Set DATABASE_URL to point to test database
  const testDatabaseUrl = `file:${TEST_DB_PATH}`;
  process.env.DATABASE_URL = testDatabaseUrl;

  // Apply migrations directly via SQL files (bypasses drizzle-kit snapshot issues)
  const db = new Database(TEST_DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Create migrations table if not exists
  db.exec(`CREATE TABLE IF NOT EXISTS __drizzle_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hash TEXT NOT NULL UNIQUE,
    created_at BIGINT NOT NULL
  );`);

  // Get applied migration hashes
  const applied = new Set(
    (db.prepare("SELECT hash FROM __drizzle_migrations").all() as Array<{ hash: string }>).map(
      (r) => r.hash,
    ),
  );

  // Read and apply migration files in order
  const migrationDir = path.join(process.cwd(), "drizzle");
  const migrationFiles = fs
    .readdirSync(migrationDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of migrationFiles) {
    const sql = fs.readFileSync(path.join(migrationDir, file), "utf8");
    const hash = createHash("sha256").update(sql).digest("hex");

    if (!applied.has(hash)) {
      console.log(`Applying migration: ${file}`);
      db.exec(sql);
      db.prepare("INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)").run(
        hash,
        Date.now(),
      );
    }
  }

  console.log("Migrations applied successfully");

  // Seed the test database with council members
  execSync("pnpm exec tsx src/db/seed.ts", {
    cwd: process.cwd(),
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });

  // Log success
  console.log("Database migrations applied and seeded successfully");
}

initializeTestDatabase();
