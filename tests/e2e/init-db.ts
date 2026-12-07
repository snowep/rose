import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

// Test database path - isolated from development data
const TEST_DB_DIR = path.join(process.cwd(), ".test-db");
const TEST_DB_PATH = path.join(TEST_DB_DIR, "e2e.db").replace(/\\\\/g, "/");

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

  // Apply migrations using the production Drizzle migrator (same as app startup)
  // This verifies the same migration path that the application uses.
  execSync("pnpm exec drizzle-kit migrate", {
    cwd: process.cwd(),
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });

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
