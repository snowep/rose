import path from "node:path";

/**
 * Canonical SQLite database file path.
 *
 * Resolution order:
 * 1. DATABASE_URL env var (optionally "file:" prefixed)
 * 2. ./data/rose.db relative to the process working directory
 *
 * Used by db/index.ts, drizzle.config.ts, and tests so every consumer
 * resolves the same database.
 */
export function resolveDatabasePath(
  databaseUrl: string | undefined,
  cwd: string = process.cwd(),
): string {
  const raw = databaseUrl?.replace(/^file:/, "") ?? "./data/rose.db";
  return path.isAbsolute(raw) ? raw : path.resolve(cwd, raw);
}
