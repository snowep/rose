import { defineConfig, devices } from "@playwright/test";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

// Authoritative E2E port - shared by all components
export const E2E_PORT = 3001;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

// Test database path - isolated from development data
const TEST_DB_DIR = path.join(process.cwd(), ".test-db");
const TEST_DB_PATH = path.join(TEST_DB_DIR, "e2e.db").replace(/\\/g, "/");

/**
 * Creates a fresh test database with migrations applied.
 * Called once per test worker at startup.
 */
function initializeTestDatabase(): void {
  // Create directory first (drizzle-kit won't do this on Windows)
  mkdirSync(TEST_DB_DIR, { recursive: true });

  // Remove existing test DB for clean state if it exists and is not locked
  if (existsSync(TEST_DB_PATH)) {
    try {
      rmSync(TEST_DB_PATH);
    } catch (e) {
      // DB may be locked by another process; let migrations open a fresh connection
      console.log("Database file exists but may be locked, will be recreated by migrations");
    }
  }

  // Set DATABASE_URL to point to test database
  process.env.DATABASE_URL = `file:${TEST_DB_PATH}`;

  // Run migrations via a one-time setup script
  // This mimics what db/index.ts does but ensures DB exists before server starts
  try {
    execSync("pnpm exec drizzle-kit migrate", {
      cwd: process.cwd(),
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: `file:${TEST_DB_PATH}` },
    });
  } catch (error) {
    console.warn("Migration skipped or failed (may run on first request):", error);
  }
}

// Pre-initialize test database at config load time (before tests start)
initializeTestDatabase();

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? [["html"], ["github"]] : [["html", { open: "never" }]],
  use: {
    baseURL: E2E_BASE_URL,
    trace: "on-first-retry",
  },
  timeout: 30_000, // Individual test timeout (separate from startup)
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm dev -p ${E2E_PORT}`,
    url: `${E2E_BASE_URL}/api/health`,
    reuseExistingServer: false, // Always start fresh - never reuse
    timeout: 60_000,
    stderr: "pipe",
    stdout: "pipe",
  },
});
