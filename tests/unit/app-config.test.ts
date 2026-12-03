import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync(path.resolve(__dirname, "../../package.json"), "utf-8")) as {
  name: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
};

describe("application configuration", () => {
  it("is named rose", () => {
    expect(pkg.name).toBe("rose");
  });

  it("declares required scripts", () => {
    for (const script of [
      "dev",
      "build",
      "start",
      "lint",
      "format:check",
      "typecheck",
      "test",
      "test:unit",
      "test:e2e",
    ]) {
      expect(pkg.scripts[script], `script "${script}" missing`).toBeTruthy();
    }
  });

  it("pins MUI 9 (Next 15 compatible line) with no MCP or Hermes dependencies", () => {
    expect(pkg.dependencies["@mui/material"]).toMatch(/^9\./);
    expect(Object.keys({ ...pkg.dependencies, ...pkg.scripts }).join(" ")).not.toMatch(
      /mcp|hermes/i,
    );
  });
});
