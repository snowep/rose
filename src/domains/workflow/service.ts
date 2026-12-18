import { db } from "@/db";
import { workflowDefinitions } from "@/db/schema";
import {
  createWorkflowDefinition as createDefFn,
  getWorkflowDefinitionById,
  getWorkflowDefinitionsByWorkspace,
  updateWorkflowDefinition,
} from "@/domains/workflow/persistent-repository";
import type {
  WorkflowDefinition,
  WorkflowDefinitionFilters,
  WorkflowDefinitionSpec,
} from "@/domains/workflow/types";
import {
  validateCreateWorkflowDefinition,
  validateWorkflowDefinitionSpec,
} from "@/domains/workflow/validation";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

export interface WorkflowDefinitionService {
  /** Create a new workflow definition. */
  createDefinition(
    workspaceId: string,
    name: string,
    description: string,
    version: string,
    spec: WorkflowDefinitionSpec,
    createdBy?: string,
  ): Promise<{ definition: WorkflowDefinition; error?: string }>;

  /** Get a workflow definition by ID. */
  getDefinition(id: string): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Get workflow definitions by workspace. */
  getDefinitionsByWorkspace(
    workspaceId: string,
    filters?: WorkflowDefinitionFilters,
  ): Promise<{ definitions: WorkflowDefinition[]; error?: string }>;

  /** Update a workflow definition. */
  updateDefinition(
    id: string,
    updates: {
      name?: string;
      description?: string | null;
      version?: string;
      status?: WorkflowDefinition["status"];
      definition?: WorkflowDefinitionSpec;
    },
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Update workflow definition status. */
  updateStatus(
    id: string,
    status: WorkflowDefinition["status"],
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Validate a workflow definition spec. */
  validateDefinition(spec: unknown): {
    valid: boolean;
    errors?: { field: string; message: string }[];
  };
}

/** Default implementation of WorkflowDefinitionService. */
export class WorkflowDefinitionServiceImpl implements WorkflowDefinitionService {
  async createDefinition(
    workspaceId: string,
    name: string,
    description: string,
    version: string,
    spec: WorkflowDefinitionSpec,
    createdBy?: string,
  ): Promise<{ definition: WorkflowDefinition; error?: string }> {
    const validation = validateCreateWorkflowDefinition({
      workspaceId,
      name,
      description,
      version,
      status: "draft",
      definition: spec,
    });

    if (!validation.success) {
      return {
        definition: {} as WorkflowDefinition,
        error: `Validation failed: ${validation.errors
          .map((issue) => issue.message)
          .join("; ")}`,
      };
    }

    const [existing] = await db
      .select({ id: workflowDefinitions.id })
      .from(workflowDefinitions)
      .where(
        and(
          eq(workflowDefinitions.workspaceId, workspaceId),
          eq(workflowDefinitions.name, name),
        ),
      );

    if (existing) {
      return {
        definition: {} as WorkflowDefinition,
        error: `A workflow definition named "${name}" already exists in this workspace`,
      };
    }

    const definition = await createDefFn(
      randomUUID(),
      workspaceId,
      name,
      description,
      version,
      "draft",
      spec,
      createdBy,
    );

    if (!definition) {
      return {
        definition: {} as WorkflowDefinition,
        error: "Failed to create workflow definition",
      };
    }

    return { definition };
  }

  async getDefinition(
    id: string,
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }> {
    const definition = await getWorkflowDefinitionById(id);
    return { definition };
  }

  async getDefinitionsByWorkspace(
    workspaceId: string,
    filters?: WorkflowDefinitionFilters,
  ): Promise<{ definitions: WorkflowDefinition[]; error?: string }> {
    const definitions = await getWorkflowDefinitionsByWorkspace(workspaceId, filters);
    return { definitions };
  }

  async updateDefinition(
    id: string,
    updates: {
      name?: string;
      description?: string | null;
      version?: string;
      status?: WorkflowDefinition["status"];
      definition?: WorkflowDefinitionSpec;
    },
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }> {
    if (updates.definition !== undefined) {
      const validation = validateWorkflowDefinitionSpec(updates.definition);

      if (!validation.success) {
        return {
          definition: null,
          error: `Invalid definition spec: ${validation.errors
            .map((issue) => issue.message)
            .join("; ")} `,
        };
      }
    }

    const definition = await updateWorkflowDefinition(id, updates);

    if (!definition) {
      return { definition: null, error: "Workflow definition not found" };
    }

    return { definition };
  }

  async updateStatus(
    id: string,
    status: WorkflowDefinition["status"],
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }> {
    const definition = await updateWorkflowDefinition(id, { status });

    if (!definition) {
      return { definition: null, error: "Workflow definition not found" };
    }

    return { definition };
  }

  validateDefinition(spec: unknown) {
    const result = validateWorkflowDefinitionSpec(spec);

    return {
      valid: result.success,
      errors: result.success ? [] : result.errors,
    };
  }
}

export const workflowDefinitionService = new WorkflowDefinitionServiceImpl();
