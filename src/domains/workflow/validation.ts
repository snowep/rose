import { z } from "zod";

/** Schema for individual step configuration validation. */
const stepConfigSchema = z.record(z.string(), z.unknown());

/** Schema for dependency validation - each step can have multiple dependencies. */
const dependencySchema = z
  .record(z.string(), z.array(z.string()))
  .optional()
  .default({});

/** Schema for input validation. */
const inputSchema = z.record(z.string(), z.unknown()).optional().default({});

/** Schema for output validation. */
const outputSchema = z.record(z.string(), z.unknown()).optional().default({});

/** JSON persistence serializes Date values to ISO strings, so accept and normalize both. */
const versionInfoSchema = z.object({
  definedAt: z.coerce.date(),
  definitionId: z.string().min(1, "definitionId is required"),
});

/** Schema for workflow definition spec validation. */
export const workflowDefinitionSpecSchema = z.object({
  stepIds: z.array(z.string().min(1)).nonempty("At least one step ID required"),
  stepTypes: z.record(z.string(), z.string()),
  stepConfig: stepConfigSchema,
  stepOrder: z.array(z.string().min(1)).nonempty("Step order must not be empty"),
  dependencies: dependencySchema,
  input: inputSchema,
  output: outputSchema,
  versionInfo: versionInfoSchema,
});

/** Schema for workflow definition minimal creation. */
export const createWorkflowDefinitionSchema = z.object({
  workspaceId: z.string().min(1, "workspaceId is required"),
  name: z.string().min(1, "name is required"),
  description: z.string().optional(),
  version: z.string().min(1, "version is required"),
  status: z.enum(["draft", "active", "deprecated"]).default("draft"),
  definition: workflowDefinitionSpecSchema,
});

/** Schema for workflow definition update payload. */
export const updateWorkflowDefinitionSchema = z.object({
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  version: z.string().optional(),
  status: z.enum(["draft", "active", "deprecated"]).optional(),
  definition: workflowDefinitionSpecSchema.optional(),
});

/** Schema for status update. */
export const updateStatusSchema = z.object({
  status: z.enum(["draft", "active", "deprecated"]),
});

/** Validation error wrapper. */
export type ValidationError = {
  field: string;
  message: string;
};

/** Convert Zod issues into the public validation error shape. */
function toValidationErrors(error: z.ZodError): ValidationError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}

/** Validate a workflow definition spec. */
export function validateWorkflowDefinitionSpec(
  spec: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = workflowDefinitionSpecSchema.safeParse(spec);

  return result.success
    ? { success: true }
    : { success: false, errors: toValidationErrors(result.error) };
}

/** Validate a workflow definition creation payload. */
export function validateCreateWorkflowDefinition(
  payload: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = createWorkflowDefinitionSchema.safeParse(payload);

  return result.success
    ? { success: true }
    : { success: false, errors: toValidationErrors(result.error) };
}

/** Validate a workflow definition update payload. */
export function validateUpdateWorkflowDefinition(
  payload: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = updateWorkflowDefinitionSchema.safeParse(payload);

  return result.success
    ? { success: true }
    : { success: false, errors: toValidationErrors(result.error) };
}

/** Validate a status update payload. */
export function validateUpdateStatus(
  payload: unknown,
): { success: true } | { success: false; errors: ValidationError[] } {
  const result = updateStatusSchema.safeParse(payload);

  return result.success
    ? { success: true }
    : { success: false, errors: toValidationErrors(result.error) };
}
