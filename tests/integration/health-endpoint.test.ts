import { GET } from "@/app/api/health/route";
import { db } from "@/db";
import { describe, expect, it, vi } from "vitest";

describe("GET /api/health", () => {
  it("returns 200 with structured response when database is ready", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toMatchObject({
      name: "Rose",
      status: "ok",
      version: expect.any(String),
      environment: expect.any(String),
      timestamp: expect.any(String),
    });
  });

  it("returns 503 with initializing status when database is unavailable", async () => {
    // Mock the database to throw an error
    vi.spyOn(db.query.councilMembers, "findFirst").mockRejectedValueOnce(
      new Error("DB unavailable"),
    );

    const response = await GET();
    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data).toMatchObject({
      name: "Rose",
      status: "initializing",
      version: expect.any(String),
      environment: expect.any(String),
      timestamp: expect.any(String),
      database: "initializing",
    });

    // Restore original function
    vi.restoreAllMocks();
  });

  it("does not expose secrets or filesystem info", async () => {
    const response = await GET();
    const data = await response.json();
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/password|secret|token|key|credential/i);
    expect(json).not.toMatch(/D:\\/);
    expect(json).not.toMatch(/\/home\/|\/Users\//);
  });
});
