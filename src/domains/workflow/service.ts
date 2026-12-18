import { db } from "@/db";
import { workflowDefinitions } from "@/db/schema";
import {
  createWorkflowDefinition as createDefFn,
  getWorkflowDefinitionById,
  getWorkflowDefinitionsByWorkspace,
  mapDbWorkflowDefinition,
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
  /** Create a new workflow definition */
  createDefinition(
    workspaceId: string,
    name: string,
    description: string,
    version: string,
    spec: WorkflowDefinitionSpec,
    createdBy?: string,
  ): Promise<{ definition: WorkflowDefinition; error?: string }>;

  /** Get a workflow definition by ID */
  getDefinition(id: string): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Get workflow definitions by workspace */
  getDefinitionsByWorkspace(
    workspaceId: string,
    filters?: WorkflowDefinitionFilters,
  ): Promise<{ definitions: WorkflowDefinition[]; error?: string }>;

  /** Update a workflow definition */
  updateDefinition(
    id: string,
    updates: {
      name?: string;
      description?: string;
      version?: string;
      status?: "draft" | "active" | "deprecated";
      definition?: Partial<WorkflowDefinitionSpec>;
    },
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Update workflow definition status */
  updateStatus(
    id: string,
    status: "draft" | "active" | "deprecated",
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }>;

  /** Validate a workflow definition spec */
  validateDefinition(spec: unknown): {
    valid: boolean;
    errors?: { field: string; message: string }[];
  };
}

/** Default implementation of WorkflowDefinitionService */
export class WorkflowDefinitionServiceImpl implements WorkflowDefinitionService {
  async createDefinition(
    workspaceId: string,
    name: string,
    description: string,
    version: string,
    spec: WorkflowDefinitionSpec,
    createdBy?: string,
  ): Promise<{ definition: WorkflowDefinition; error?: string }> {
    // Validate the payload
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
          .map((e: { message: string }) => e.message)
          .join("; ")}`,
      };
    }

    // Check workspace doesn't already have a definition with this name
    const existing = await db
      .select()
      .from(workflowDefinitions)
      .where(
        and(eq(workflowDefinitions.workspaceId, workspaceId), eq(workflowDefinitions.name, name)),
      );

    if (existing.length > 0) {
      return {
        definition: {} as WorkflowDefinition,
        error: `A workflow definition named "${name}" already exists in this workspace`,
      };
    }

    // Create the definition using the repository function
    const newDef = await createDefFn(
      randomUUID(),
      workspaceId,
      name,
      description,
      version,
      "draft",
      JSON.stringify(spec),
      createdBy,
    );

    if (!newDef) {
      return {
        definition: {} as WorkflowDefinition,
        error: "Failed to create workflow definition",
      };
    }

    const mapped = mapDbWorkflowDefinition(newDef);
    return { definition: mapped };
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
      description?: string;
      version?: string;
      status?: "draft" | "active" | "deprecated";
      definition?: Partial<WorkflowDefinitionSpec>;
    },
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }> {
    // Validate if spec is being updated
    if (updates.definition) {
      const specValidation = validateWorkflowDefinitionSpec(updates.definition);
      if (!specValidation.success) {
        return {
          definition: null,
          error: `Invalid definition spec: ${specValidation.errors
            .map((e: { message: string }) => e.message)
            .join("; ")}`,
        };
      }
    }

    // Transform updates to match repository expectations
    const repoUpdates: {
      name?: string;
      description?: string;
      version?: string;
      status?: "draft" | "active" | "deprecated";
      definition?: string;
    } = {};

    if (updates.name !== undefined) repoUpdates.name = updates.name;
    if (updates.description !== undefined) repoUpdates.description = updates.description;
    if (updates.version !== undefined) repoUpdates.version = updates.version;
    if (updates.status !== undefined) repoUpdates.status = updates.status;
    if (updates.definition) repoUpdates.definition = JSON.stringify(updates.definition);

    const result = await updateWorkflowDefinition(id, repoUpdates);

    if (!result) {
      return { definition: null, error: "Workflow definition not found" };
    }

    return { definition: result };
  }

  async updateStatus(
    id: string,
    status: "draft" | "active" | "deprecated",
  ): Promise<{ definition: WorkflowDefinition | null; error?: string }> {
    if (!["draft", "active", "deprecated"].includes(status)) {
      return {
        definition: null,
        error: `Invalid status: ${status}`,
      };
    }

    const result = await updateWorkflowDefinition(id, { status });

    if (!result) {
      return { definition: null, error: "Workflow definition not found" };
    }

    return { definition: result };
  }

  validateDefinition(spec: unknown) {
    const result = validateWorkflowDefinitionSpec(spec);
    return {
      valid: result.success,
      errors: result.success
        ? []
        : result.errors.map((e: { field: string; message: string }) => ({
            field: e.field,
            message: e.message,
          })),
    };
  }
}
export const workflowDefinitionService = new WorkflowDefinitionServiceImpl();
