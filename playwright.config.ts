import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// Authoritative E2E port - shared by all components
export const E2E_PORT = 3001;
export const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

// Test database path (must match tests/e2e/init-db.ts)
const TEST_DB_PATH = path.resolve(process.cwd(), ".test-db", "e2e.db").replace(/\\/g, "/");
const TEST_DATABASE_URL = `file:${TEST_DB_PATH}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Single worker required for database isolation - all tests use same test DB
  reporter: process.env.CI ? [["html"], ["github"]] : [["html", { open: "never" }]],
  use: {
    baseURL: E2E_BASE_URL,
    trace: "on-first-retry",
  },
  timeout: 60_000, // Individual test timeout — root page cold-compiles in ~27s on Windows dev
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `npx tsx tests/e2e/init-db.ts && pnpm dev -p ${E2E_PORT}`,
    // Root route: its first compile takes ~27s — waiting on it warms the page so
    // tests never hit a cold compile longer than the 30s test timeout
    url: E2E_BASE_URL,
    reuseExistingServer: true, // Reuse existing dev server
    timeout: 120_000, // Cold dev-server start on Windows exceeds 60s
    stderr: "pipe",
    stdout: "pipe",
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      FOUNDER_AGENT_ID: "agent-steve-jobs",
    },
  },
});
