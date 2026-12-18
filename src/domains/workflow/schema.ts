import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const workflowDefinitions = sqliteTable(
  "workflow_definitions",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    version: text("version").notNull(),
    status: text("status", { enum: ["draft", "active", "deprecated"] })
      .notNull()
      .default("draft"),
    definition: text("definition", { mode: "json" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .default(sql`(unixepoch() * 1000)`)
      .notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (table) => ({
    workspaceIdx: index("workflow_definitions_workspace_id_idx").on(table.workspaceId),
    nameIdx: uniqueIndex("workflow_definitions_name_workspace_unique_idx").on(
      table.name,
      table.workspaceId,
    ),
    statusIdx: index("workflow_definitions_status_idx").on(table.status),
  }),
);
