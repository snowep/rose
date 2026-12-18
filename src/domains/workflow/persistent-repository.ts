import { db } from "@/db/index";
import { workflowDefinitions } from "@/db/schema";
import type { WorkflowDefinition, WorkflowDefinitionSpec } from "@/domains/workflow/types";
import { workflowDefinitionSpecSchema } from "@/domains/workflow/validation";
import { and, eq } from "drizzle-orm";

/** Database schema type inference */
export type DbWorkflowDefinition = typeof workflowDefinitions.$inferSelect;

/** Map a database row to a WorkflowDefinition entity. */
export function mapDbWorkflowDefinition(row: DbWorkflowDefinition): WorkflowDefinition {
  const parsedDefinition = workflowDefinitionSpecSchema.safeParse(row.definition);

  if (!parsedDefinition.success) {
    throw new Error(
      `Stored workflow definition "${row.id}" is invalid: ${parsedDefinition.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }

  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    description: row.description ?? undefined,
    version: row.version,
    status: row.status,
    definition: parsedDefinition.data,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy ?? undefined,
    updatedBy: row.updatedBy ?? undefined,
  };
}

/** Get a workflow definition by ID. */
export async function getWorkflowDefinitionById(
  id: string,
): Promise<WorkflowDefinition | null> {
  const [row] = await db
    .select()
    .from(workflowDefinitions)
    .where(eq(workflowDefinitions.id, id));

  return row ? mapDbWorkflowDefinition(row) : null;
}

/** Get workflow definitions by workspace. */
export async function getWorkflowDefinitionsByWorkspace(
  workspaceId: string,
  filters?: { status?: WorkflowDefinition["status"]; name?: string },
): Promise<WorkflowDefinition[]> {
  const conditions = [eq(workflowDefinitions.workspaceId, workspaceId)];

  if (filters?.status) {
    conditions.push(eq(workflowDefinitions.status, filters.status));
  }
  if (filters?.name) {
    conditions.push(eq(workflowDefinitions.name, filters.name));
  }

  const rows = await db
    .select()
    .from(workflowDefinitions)
    .where(and(...conditions))
    .orderBy(workflowDefinitions.createdAt);

  return rows.map(mapDbWorkflowDefinition);
}

/** Create a new workflow definition. */
export async function createWorkflowDefinition(
  id: string,
  workspaceId: string,
  name: string,
  description: string | null,
  version: string,
  status: WorkflowDefinition["status"],
  definition: WorkflowDefinitionSpec,
  createdBy?: string | null,
): Promise<WorkflowDefinition | null> {
  await db.insert(workflowDefinitions).values({
    id,
    workspaceId,
    name,
    description,
    version,
    status,
    definition,
    createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return getWorkflowDefinitionById(id);
}

/** Update a workflow definition without implicitly changing its declared version. */
export async function updateWorkflowDefinition(
  id: string,
  updates: Partial<{
    name: string;
    description: string | null;
    version: string;
    status: WorkflowDefinition["status"];
    definition: WorkflowDefinitionSpec;
  }>,
): Promise<WorkflowDefinition | null> {
  const [existing] = await db
    .select({ id: workflowDefinitions.id })
    .from(workflowDefinitions)
    .where(eq(workflowDefinitions.id, id));

  if (!existing) {
    return null;
  }

  await db
    .update(workflowDefinitions)
    .set({
      ...updates,
      updatedAt: new Date(),
    })
    .where(eq(workflowDefinitions.id, id));

  return getWorkflowDefinitionById(id);
}

/** Delete a workflow definition. */
export async function deleteWorkflowDefinition(id: string): Promise<boolean> {
  const [deleted] = await db
    .delete(workflowDefinitions)
    .where(eq(workflowDefinitions.id, id))
    .returning({ id: workflowDefinitions.id });

  return deleted !== undefined;
}
