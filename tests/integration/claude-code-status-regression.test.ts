import { ClaudeCodeRuntimeAdapter } from "@/domains/council/runtime/claude-code-adapter";
import { spawn } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  return {
    ...actual,
    spawn: vi.fn(),
  };
});

describe("Claude Code status polling regression — no model probe", () => {
  const mockSpawn = vi.mocked(spawn);
  let adapter: ClaudeCodeRuntimeAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    adapter = new ClaudeCodeRuntimeAdapter();
    // Force availability + auth to succeed so isUsable() proceeds past the
    // early-return guards. These stubs bypass spawn entirely.
    vi.spyOn(adapter, "checkAvailability").mockResolvedValue({
      available: true,
      version: "1.52.0",
    });
    vi.spyOn(adapter, "checkAuthentication").mockResolvedValue({
      authenticated: true,
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("isUsable() never spawns claude -p on repeated calls", async () => {
    // Simulate three automatic status polls at 30s intervals.
    await adapter.isUsable();
    await adapter.isUsable();
    await adapter.isUsable();

    // spawn must never have been invoked with the -p probe argument.
    const spawnCalls = mockSpawn.mock.calls;
    const probeCalls = spawnCalls.filter(
      (args) => Array.isArray(args[1]) && args[1].includes("-p"),
    );
    expect(probeCalls.length).toBe(0);
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  it("verifyUsability() does spawn claude -p when explicitly invoked", async () => {
    // Confirm the test can detect a probe when one actually happens.
    const mockClose = vi.fn();
    mockSpawn.mockReturnValue({
      stderr: { on: vi.fn() },
      on: mockClose,
      once: vi.fn((event, callback) => {
        if (event === "close") {
          setTimeout(() => callback(0), 0);
        }
      }),
      stdout: { on: vi.fn() },
    } as any);
    mockClose.mockImplementation((_code: number | null) => {});

    await adapter.verifyUsability();

    expect(mockSpawn).toHaveBeenCalled();
    const callArgs = mockSpawn.mock.calls[0];
    expect(callArgs).toBeDefined();
    if (callArgs) {
      expect(callArgs[1]).toContain("-p");
    }
  });
});
