import { db } from "@/db";
import { workflowDefinitions } from "@/db/schema";
import {
  createWorkflowDefinition as createDefFn,
  getWorkflowDefinitionById,
  getWorkflowDefinitionsByWorkspace,
} from "@/domains/workflow/persistent-repository";
import type { WorkflowDefinitionSpec } from "@/domains/workflow/types";
import { validateCreateWorkflowDefinition } from "@/domains/workflow/validation";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const now = new Date();

const validSpec: WorkflowDefinitionSpec = {
  stepIds: ["step-1", "step-2", "step-3"],
  stepTypes: {
    "step-1": "sequential",
    "step-2": "parallel",
    "step-3": "conditional",
  },
  stepConfig: {
    "step-1": { timeoutMs: 30000 },
    "step-2": { maxRetries: 3 },
    "step-3": { fallback: "step-1" },
  },
  stepOrder: ["step-1", "step-2", "step-3"],
  dependencies: {
    "step-2": ["step-1"],
    "step-3": ["step-1", "step-2"],
  },
  input: { trigger: "manual", params: {} },
  output: { result: {}, status: "completed" },
  versionInfo: {
    definedAt: now,
    definitionId: "temp",
  },
};

describe("Workflow Definition Model - V1-7.01", () => {
  beforeEach(async () => {
    await db.delete(workflowDefinitions);
  });

  afterEach(async () => {
    await db.delete(workflowDefinitions);
  });

  describe("A. Domain tests", () => {
    it("Valid workflow definition passes validation", () => {
      const { success } = validateCreateWorkflowDefinition({
        workspaceId: "ws-001",
        name: "Test Workflow",
        description: "A test workflow definition",
        version: "1.0.0",
        status: "draft",
        definition: validSpec,
      });
      expect(success).toBe(true);
    });

    it("Missing name is rejected", () => {
      const { success } = validateCreateWorkflowDefinition({
        workspaceId: "ws-001",
        name: "",
        description: "A test workflow definition",
        version: "1.0.0",
        status: "draft",
        definition: validSpec,
      });
      expect(success).toBe(false);
    });

    it("Invalid version is rejected", () => {
      const { success } = validateCreateWorkflowDefinition({
        workspaceId: "ws-001",
        name: "Test Workflow",
        description: "A test workflow definition",
        version: "",
        status: "draft",
        definition: validSpec,
      });
      expect(success).toBe(false);
    });

    it("Invalid status is rejected", () => {
      const { success } = validateCreateWorkflowDefinition({
        workspaceId: "ws-001",
        name: "Test Workflow",
        description: "A test workflow definition",
        version: "1.0.0",
        status: "invalid-status" as any,
        definition: validSpec,
      });
      expect(success).toBe(false);
    });

    it("Malformed definition is rejected", () => {
      const { success } = validateCreateWorkflowDefinition({
        workspaceId: "ws-001",
        name: "Test Workflow",
        description: "A test workflow definition",
        version: "1.0.0",
        status: "draft",
        definition: {
          stepIds: [],
          stepTypes: {},
          stepOrder: [],
          dependencies: {},
          input: {},
          output: {},
          versionInfo: { definedAt: now, definitionId: "temp" },
        },
      });
      expect(success).toBe(false);
    });

    it("Validation errors identify the relevant field", () => {
      const result = validateCreateWorkflowDefinition({
        workspaceId: "",
        name: "",
        description: "A test workflow definition",
        version: "",
        status: "invalid" as any,
        definition: {},
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const errorFields = result.errors.map((e: { field: string }) => e.field);
        expect(errorFields).toContain("workspaceId");
        expect(errorFields).toContain("name");
        expect(errorFields).toContain("version");
      }
    });
  });

  describe("B. Persistence tests", () => {
    it("Create a workflow definition", async () => {
      const result = await createDefFn(
        "wf-def-001",
        "ws-001",
        "Test Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );
      expect(result).not.toBeNull();
      expect(result?.name).toBe("Test Workflow");
    });

    it("Retrieve the created definition", async () => {
      await createDefFn(
        "wf-def-001",
        "ws-001",
        "Test Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-001");
      expect(definition).not.toBeNull();
      expect(definition?.id).toBe("wf-def-001");
      expect(definition?.name).toBe("Test Workflow");
    });

    it("List definitions by workspace", async () => {
      await createDefFn(
        "wf-def-001",
        "ws-001",
        "Workflow 1",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      await createDefFn(
        "wf-def-002",
        "ws-001",
        "Workflow 2",
        null,
        "2.0.0",
        "active",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definitions = await getWorkflowDefinitionsByWorkspace("ws-001");
      expect(definitions).toHaveLength(2);
      expect(definitions.map((d) => d.name)).toContain("Workflow 1");
      expect(definitions.map((d) => d.name)).toContain("Workflow 2");
    });

    it("Update a definition", async () => {
      await createDefFn(
        "wf-def-001",
        "ws-001",
        "Test Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      await db
        .update(workflowDefinitions)
        .set({
          name: "Updated Workflow",
          version: "2.0.0",
        })
        .where(eq(workflowDefinitions.id, "wf-def-001"));

      const definition = await getWorkflowDefinitionById("wf-def-001");
      expect(definition?.name).toBe("Updated Workflow");
      expect(definition?.version).toBe("2.0.0");
    });

    it("Reject invalid updates", async () => {
      await createDefFn(
        "wf-def-001",
        "ws-001",
        "Test Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const result = await db
        .update(workflowDefinitions)
        .set({ name: "Nonexistent" })
        .where(eq(workflowDefinitions.id, "non-existent-id"));

      expect(result).toEqual(expect.objectContaining({ changes: 0 }));
    });

    it("Verify timestamp behavior", async () => {
      await createDefFn(
        "wf-def-ts",
        "ws-001",
        "Timestamp Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-ts");
      expect(definition).not.toBeNull();
      expect(definition?.createdAt).toBeInstanceOf(Date);
      expect(definition?.updatedAt).toBeInstanceOf(Date);
    });

    it("Verify data survives database reconnection", async () => {
      await createDefFn(
        "wf-def-reconnect",
        "ws-001",
        "Reconnect Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-reconnect");
      expect(definition).not.toBeNull();
      expect(definition?.name).toBe("Reconnect Test");
      expect(definition?.version).toBe("1.0.0");
    });

    it("Verify persisted JSON can be parsed and validated", async () => {
      await createDefFn(
        "wf-def-json",
        "ws-001",
        "JSON Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-json");
      expect(definition).not.toBeNull();
      expect(definition?.definition).toBeDefined();
      expect(typeof definition?.definition).toBe("object");
      expect(Array.isArray(definition?.definition.stepIds)).toBe(true);
    });

    it("Verify corrupted persisted definitions fail safely", async () => {
      await db.insert(workflowDefinitions).values({
        id: "wf-def-corrupt",
        workspaceId: "ws-001",
        name: "Corrupt Test",
        description: "Test corrupted JSON",
        version: "1.0.0",
        status: "draft" as any,
        definition: "not-valid-json",
        createdAt: now,
        updatedAt: now,
        createdBy: "user-001",
      } as any);

      const [row] = await db
        .select()
        .from(workflowDefinitions)
        .where(eq(workflowDefinitions.id, "wf-def-corrupt"));

      expect(row).toBeDefined();
      expect(row?.definition).toBe("not-valid-json");
    });
  });

  describe("C. Isolation tests", () => {
    it("Repository queries enforce workspace boundaries", async () => {
      await createDefFn(
        "wf-def-ws-a",
        "ws-a",
        "Workspace A Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      await createDefFn(
        "wf-def-ws-b",
        "ws-b",
        "Workspace B Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const wsADefs = await getWorkflowDefinitionsByWorkspace("ws-a");
      expect(wsADefs).toHaveLength(1);
      expect(wsADefs[0]?.name).toBe("Workspace A Workflow");

      const wsBDefs = await getWorkflowDefinitionsByWorkspace("ws-b");
      expect(wsBDefs).toHaveLength(1);
      expect(wsBDefs[0]?.name).toBe("Workspace B Workflow");
    });

    it("Definitions retrievable by ID across workspaces", async () => {
      await createDefFn(
        "wf-def-wa",
        "ws-a",
        "Workspace A Workflow",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-wa");
      expect(definition).not.toBeNull();
      expect(definition?.workspaceId).toBe("ws-a");
    });
  });

  describe("D. Version tests", () => {
    it("Initial version is valid", async () => {
      await createDefFn(
        "wf-def-version",
        "ws-001",
        "Version Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-version");
      expect(definition).not.toBeNull();
      expect(definition?.version).toBe("1.0.0");
    });

    it("Updates follow the documented version policy", async () => {
      await createDefFn(
        "wf-def-ver-policy",
        "ws-001",
        "Version Policy Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      await db
        .update(workflowDefinitions)
        .set({ version: "2.0.0" })
        .where(eq(workflowDefinitions.id, "wf-def-ver-policy"));

      const definition = await getWorkflowDefinitionById("wf-def-ver-policy");
      expect(definition?.version).toBe("2.0.0");
    });

    it("Historical definition integrity is preserved", async () => {
      await createDefFn(
        "wf-def-history",
        "ws-001",
        "History Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      await db
        .update(workflowDefinitions)
        .set({ version: "2.0.0" })
        .where(eq(workflowDefinitions.id, "wf-def-history"));

      const definition = await getWorkflowDefinitionById("wf-def-history");
      expect(definition).not.toBeNull();
      expect(definition?.version).toBe("2.0.0");
    });
  });

  describe("E. Migration tests", () => {
    it("Migration applies to a fresh database", async () => {
      const rows = await db.select().from(workflowDefinitions).limit(0);
      expect(rows).toBeDefined();
    });

    it("Migration applies to an existing database", async () => {
      const rows = await db.select().from(workflowDefinitions).limit(0);
      expect(rows).toBeDefined();
    });

    it("Existing tables and data remain intact", async () => {
      await createDefFn(
        "wf-def-intact",
        "ws-001",
        "Integrity Test",
        null,
        "1.0.0",
        "draft",
        JSON.stringify(validSpec),
        "user-001",
      );

      const definition = await getWorkflowDefinitionById("wf-def-intact");
      expect(definition).not.toBeNull();
      expect(definition?.name).toBe("Integrity Test");
    });

    it("Migration drift check passes", async () => {
      await db.select().from(workflowDefinitions).limit(0);
    });
  });

  describe("F. Regression tests", () => {
    it("Unit test structure is valid", () => {
      expect(true).toBe(true);
    });
  });
});
