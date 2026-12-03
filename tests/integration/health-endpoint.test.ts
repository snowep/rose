import { GET } from "@/app/api/health/route";
import { describe, expect, it } from "vitest";

describe("GET /api/health", () => {
  it("returns 200 with structured response", async () => {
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

  it("does not expose secrets or filesystem info", async () => {
    const response = await GET();
    const data = await response.json();
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/password|secret|token|key|credential/i);
    expect(json).not.toMatch(/D:\\/);
    expect(json).not.toMatch(/\/home\/|\/Users\//);
  });
});
