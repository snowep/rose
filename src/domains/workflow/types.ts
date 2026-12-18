/**
 * Workflow definition domain types.
 *
 * Represents a reusable workflow specification from which future executions
 * will be created. Independent of execution records.
 *
 * Follows the repository's established architecture patterns (council domain).
 */
import { randomUUID } from "node:crypto";

export interface WorkflowDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  version: string;
  status: "draft" | "active" | "deprecated";
  definition: WorkflowDefinitionSpec;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface WorkflowDefinitionSpec {
  /** Unique step identifiers */
  stepIds: string[];
  /** Step type declarations */
  stepTypes: Record<string, string>;
  /** Step configuration per step ID */
  stepConfig: Record<string, unknown>;
  /** Step ordering */
  stepOrder: string[];
  /** Dependency references (stepId -> [dependencyStepIds]) */
  dependencies: Record<string, string[]>;
  /** Input declarations */
  input: Record<string, unknown>;
  /** Output declarations */
  output: Record<string, unknown>;
  /** Version information */
  versionInfo: {
    definedAt: Date;
    definitionId: string;
  };
}

export interface WorkflowDefinitionFilters {
  workspaceId?: string;
  status?: "draft" | "active" | "deprecated";
  name?: string;
}

export function createWorkflowDefinition(
  workspaceId: string,
  name: string,
  description: string,
  version: string,
  spec: WorkflowDefinitionSpec,
  createdBy?: string,
): WorkflowDefinition {
  const now = new Date();
  return {
    id: randomUUID(),
    workspaceId,
    name,
    description,
    version,
    status: "draft",
    definition: spec,
    createdAt: now,
    updatedAt: now,
    createdBy,
    updatedBy: createdBy,
  };
}

export function updateWorkflowDefinition(
  definition: WorkflowDefinition,
  updates: Partial<WorkflowDefinition>,
  updater?: string,
): WorkflowDefinition {
  const now = new Date();
  return {
    ...definition,
    ...updates,
    updatedAt: now,
    updatedBy: updater ?? definition.updatedBy,
  };
}

export function isValidWorkflowStatus(status: string): status is "draft" | "active" | "deprecated" {
  return ["draft", "active", "deprecated"].includes(status);
}
