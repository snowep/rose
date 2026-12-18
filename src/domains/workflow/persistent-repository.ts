import { db } from "@/db/index";
import { workflowDefinitions } from "@/db/schema";
import type { WorkflowDefinition } from "@/domains/workflow/types";
import { and, eq } from "drizzle-orm";

/** Database schema type inference */
export type DbWorkflowDefinition = typeof workflowDefinitions.$inferSelect;

/** Map a database row to a WorkflowDefinition entity */
export function mapDbWorkflowDefinition(m: DbWorkflowDefinition): WorkflowDefinition {
  let definition: any;
  try {
    definition = JSON.parse(m.definition as string);
  } catch {
    definition = {};
  }

  return {
    id: m.id,
    workspaceId: m.workspaceId,
    name: m.name,
    description: m.description,
    version: m.version,
    status: m.status,
    definition,
    createdAt: m.createdAt ? new Date(Number(m.createdAt)) : new Date(),
    updatedAt: m.updatedAt ? new Date(Number(m.updatedAt)) : new Date(),
    createdBy: m.createdBy ?? undefined,
    updatedBy: m.updatedBy ?? undefined,
  };
}

/** Get a workflow definition by ID */
export async function getWorkflowDefinitionById(id: string): Promise<WorkflowDefinition | null> {
  const [row] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, id));

  return row ? mapDbWorkflowDefinition(row) : null;
}

/** Get workflow definitions by workspace */
export async function getWorkflowDefinitionsByWorkspace(
  workspaceId: string,
  filters?: { status?: string; name?: string },
): Promise<WorkflowDefinition[]> {
  const conditions = [eq(workflowDefinitions.workspaceId, workspaceId)];

  if (filters?.status) {
    conditions.push(eq(workflowDefinitions.status, filters.status as any));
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

/** Create a new workflow definition */
export async function createWorkflowDefinition(
  id: string,
  workspaceId: string,
  name: string,
  description: string | null,
  version: string,
  status: "draft" | "active" | "deprecated",
  definition: string,
  createdBy?: string | null,
): Promise<WorkflowDefinition | null> {
  // Auto-increment version if not explicitly provided
  // This ensures version changes on every update, preventing silent destructive overwrites
  const currentDef = await getWorkflowDefinitionById(id)
  if (currentDef && !updates.version) {
    const currentVersion = currentDef.version || '1.0.0'
    const [major, minor] = currentVersion.split('.').map(Number)
    const newVersion = `${major}.${(minor || 0) + 1}`
    updates.version = newVersion
  }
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

/** Update a workflow definition */
export async function updateWorkflowDefinition(
  id: string,
  updates: Partial<{
    name?: string;
    description?: string;
    version?: string;
    status?: "draft" | "active" | "deprecated";
    definition?: string;
  }>,
): Promise<WorkflowDefinition | null> {
  // Auto-increment version if not explicitly provided
  // This ensures version changes on every update, preventing silent destructive overwrites
  const currentDef = await getWorkflowDefinitionById(id)
  if (currentDef && !updates.version) {
    const currentVersion = currentDef.version || '1.0.0'
    const [major, minor] = currentVersion.split('.').map(Number)
    const newVersion = `${major}.${(minor || 0) + 1}`
    updates.version = newVersion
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

/** Delete a workflow definition */
export async function deleteWorkflowDefinition(id: string): Promise<boolean> {
  const [result] = await db
    .delete(workflowDefinitions)
    .where(eq(workflowDefinitions.id, id))
    .returning();

  return result !== undefined;
}
