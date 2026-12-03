import { defineConfig } from "drizzle-kit";

// Use the same canonical path resolution as src/db/index.ts so migrations,
// the app, and tests always target the same database.
const url = process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./data/rose.db";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url,
  },
  verbose: true,
  strict: true,
});
