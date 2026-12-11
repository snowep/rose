import { GET } from "@/app/api/council/claude-code/status/route";
import { claudeCodeRuntime } from "@/domains/council/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/domains/council/runtime", () => ({
  claudeCodeRuntime: {
    isUsable: vi.fn(),
  },
}));

describe("GET /api/council/claude-code/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("returns 200 with connected status and version when the CLI is available", async () => {
    vi.mocked(claudeCodeRuntime.isUsable).mockResolvedValue({
      available: true,
      usable: true,
      version: "1.52.0",
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.installed).toBe(true);
    expect(body.authenticated).toBe(true);
    expect(body.version).toBe("1.52.0");
    expect(body.error).toBeUndefined();
    expect(body.lastCheckedAt).toEqual(expect.any(String));
  });

  it("returns 200 with disconnected status and the real error when the CLI is unavailable", async () => {
    vi.mocked(claudeCodeRuntime.isUsable).mockResolvedValue({
      available: true,
      usable: false,
      authenticated: false,
      error: "spawn claude ENOENT",
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.installed).toBe(true);
    expect(body.authenticated).toBe(false);
    expect(body.version).toBeUndefined();
    expect(body.error).toBe("spawn claude ENOENT");
    expect(body.lastCheckedAt).toEqual(expect.any(String));
  });

  it("returns disconnected with a timeout error when the check hangs", async () => {
    vi.mocked(claudeCodeRuntime.isUsable).mockResolvedValue({
      available: false,
      usable: false,
      error: "timeout",
    });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.installed).toBe(false);
    expect(body.authenticated).toBe(false);
    expect(body.error).toBe("timeout");
  });
});
