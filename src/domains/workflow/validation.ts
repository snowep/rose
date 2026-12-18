import { z } from "zod";

/** Schema for individual step configuration validation */
const stepConfigSchema = z.record(z.any());

/** Schema for dependency validation - each step can have multiple dependencies */
const dependencySchema = z.record(z.string(), z.array(z.string())).optional().default({});

/** Schema for input validation */
const inputSchema = z.record(z.any()).optional().default({});

/** Schema for output validation */
const outputSchema = z.record(z.any()).optional().default({});

/** Schema for version info validation */
const versionInfoSchema = z.object({
  definedAt: z.date(),
  definitionId: z.string(),
});

/** Schema for workflow definition spec validation */
export const workflowDefinitionSpecSchema = z.object({
  stepIds: z.array(z.string()).nonempty("At least one step ID required"),
  stepTypes: z.record(z.string()),
  stepConfig: stepConfigSchema,
  stepOrder: z.array(z.string()).nonempty("Step order must not be empty"),
  dependencies: dependencySchema,
  input: inputSchema,
  output: outputSchema,
  versionInfo: versionInfoSchema,
});

/** Schema for workflow definition minimal creation */
export const createWorkflowDefinitionSchema = z.object({
  workspaceId: z.string().nonempty("workspaceId is required"),
  name: z.string().nonempty("name is required"),
  description: z.string().optional(),
  version: z.string().nonempty("version is required"),
  status: z.enum(["draft", "active", "deprecated"]).default("draft"),
  definition: workflowDefinitionSpecSchema,
});

/** Schema for workflow definition update payload */
export const updateWorkflowDefinitionSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  version: z.string().optional(),
  status: z.enum(["draft", "active", "deprecated"]).optional(),
  definition: workflowDefinitionSpecSchema.optional(),
});

/** Schema for status update */
export const updateStatusSchema = z.object({
  status: z.enum(["draft", "active", "deprecated"]),
});

/** Validation error wrapper */
export type ValidationError = {
  field: string;
  message: string;
};

/** Validate a workflow definition spec */
export function validateWorkflowDefinitionSpec(
  spec: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = workflowDefinitionSpecSchema.safeParse(spec);
  if (result.success) {
    return { success: true };
  }
  return {
    success: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}

/** Validate a workflow definition creation payload */
export function validateCreateWorkflowDefinition(
  payload: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = createWorkflowDefinitionSchema.safeParse(payload);
  if (result.success) {
    return { success: true };
  }
  return {
    success: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}

/** Validate a workflow definition update payload */
export function validateUpdateWorkflowDefinition(
  payload: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = updateWorkflowDefinitionSchema.safeParse(payload);
  if (result.success) {
    return { success: true };
  }
  return {
    success: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}

/** Validate a status update payload */
export function validateUpdateStatus(payload: unknown):
  | {
      success: true;
    }
  | {
      success: false;
      errors: ValidationError[];
    } {
  const result = updateStatusSchema.safeParse(payload);
  if (result.success) {
    return { success: true };
  }
  return {
    success: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}
