import { claudeCodeRuntime } from "@/domains/council/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/domains/council/runtime", () => ({
  claudeCodeRuntime: {
    verifyUsability: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  requirePrincipal: vi.fn().mockResolvedValue({ id: "owner-principal", type: "owner" }),
}));

describe("POST /api/council/claude-code/verify-usability", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  const mockResult = (
    overrides: Partial<{
      available: boolean;
      usable: boolean;
      authenticated: boolean;
      executionReady: boolean;
      error?: string;
      errorType?: "unavailable" | "auth" | "permission" | "execution" | "timeout" | "cancelled";
    }> = {},
  ) => {
    return {
      available: true,
      usable: true,
      authenticated: true,
      executionReady: true,
      ...overrides,
    };
  };

  const post = async () => {
    const mod = await import("@/app/api/council/claude-code/verify-usability/route");
    const mockRequest = new Request("http://localhost/test", {
      method: "POST",
    }) as unknown as import("next/server").NextRequest;
    return mod.POST(mockRequest);
  };

  it("reports installed=true when the CLI is available but not authenticated", async () => {
    vi.mocked(claudeCodeRuntime.verifyUsability).mockResolvedValue(
      mockResult({
        available: true,
        usable: false,
        authenticated: false,
        executionReady: false,
        errorType: "auth",
        error: "/Users/root/.claude/config.json: permission denied",
      }),
    );

    const res = await post();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.installed).toBe(true);
    expect(body.authenticated).toBe(false);
    expect(body.executionReady).toBe(false);
  });

  it("never returns raw executable paths in the public error field", async () => {
    vi.mocked(claudeCodeRuntime.verifyUsability).mockResolvedValue(
      mockResult({
        available: false,
        usable: false,
        authenticated: false,
        executionReady: false,
        errorType: "unavailable",
        error: "Claude Code CLI not found: C:\\Users\\root\\AppData\\Local\\claude\\claude.exe",
      }),
    );

    const res = await post();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.error).not.toContain("C:\\");
    expect(body.error).not.toContain("AppData");
    expect(body.error).not.toContain("claude.exe");
    expect(body.error).toBe("Claude Code CLI is unavailable.");
    expect(body.sanitizedError).toBe("Claude Code CLI is unavailable.");
  });

  it("never returns raw stderr in either public error field", async () => {
    vi.mocked(claudeCodeRuntime.verifyUsability).mockResolvedValue(
      mockResult({
        available: true,
        usable: false,
        authenticated: false,
        executionReady: false,
        errorType: "execution",
        error:
          "/bin/bash: /usr/local/bin/claude: Permission denied\nstderr output with /etc/passwd path and token sk-abcdef1234567890abcdef12",
      }),
    );

    const res = await post();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.error).not.toContain("/bin/bash");
    expect(body.error).not.toContain("/usr/local/bin");
    expect(body.error).not.toContain("/etc/passwd");
    expect(body.error).not.toContain("sk-");
    expect(body.error).toBe("Claude Code verification failed.");
    expect(body.sanitizedError).toBe("Claude Code verification failed.");
    expect(body.sanitizedError).not.toContain("/etc/passwd");
    expect(body.sanitizedError).not.toContain("sk-");
  });

  it.each([
    ["unavailable", "Claude Code CLI is unavailable."],
    ["auth", "Claude Code authentication is required."],
    ["permission", "Claude Code execution permission denied."],
    ["timeout", "Claude Code verification timed out."],
    ["execution", "Claude Code verification failed."],
    ["cancelled", "Verification was cancelled."],
  ])("maps %s errorType to the fixed public message", async (errorType, expectedMessage) => {
    vi.mocked(claudeCodeRuntime.verifyUsability).mockResolvedValue(
      mockResult({
        available: true,
        usable: false,
        authenticated: false,
        executionReady: false,
        errorType: errorType as any,
        error: `raw diagnostic with /secret/path and stderr content for ${errorType}`,
      }),
    );

    const res = await post();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.error).toBe(expectedMessage);
    expect(body.sanitizedError).toBe(expectedMessage);
    expect(body.errorType).toBe(errorType);
    expect(body.error).not.toContain("/secret/path");
    expect(body.sanitizedError).not.toContain("/secret/path");
    expect(body.error).not.toContain("stderr content");
    expect(body.sanitizedError).not.toContain("stderr content");
  });

  it("returns a 500 with fixed public message on unexpected exception", async () => {
    vi.mocked(claudeCodeRuntime.verifyUsability).mockRejectedValue(
      new Error("Unexpected boom: /hidden/path/stacktrace"),
    );

    const res = await post();
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe("Claude Code verification failed.");
    expect(body.sanitizedError).toBe("Claude Code verification failed.");
    expect(body.error).not.toContain("/hidden/path");
    expect(body.sanitizedError).not.toContain("/hidden/path");
    expect(body.error).not.toContain("stacktrace");
    expect(body.sanitizedError).not.toContain("stacktrace");
    expect(body.installed).toBe(false);
    expect(body.authenticated).toBe(false);
    expect(body.executionReady).toBe(false);
  });
});
