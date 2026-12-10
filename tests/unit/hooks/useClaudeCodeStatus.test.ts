// @vitest-environment jsdom
import { useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const fetchMock = vi.spyOn(globalThis, "fetch");

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("useClaudeCodeStatus", () => {
  beforeEach(() => {
    fetchMock.mockClear();
    fetchMock.mockResolvedValue(
      jsonResponse({
        installed: true,
        usable: true,
        authenticated: true,
        version: "1.52.0",
        lastCheckedAt: "t-checked",
      }),
    );
  });

  afterEach(() => {
    fetchMock.mockReset();
  });

  it("polls the status endpoint on mount and reports connected with version", async () => {
    const { result } = renderHook(() => useClaudeCodeStatus({ intervalMs: 999_999_999 }));

    expect(result.current.status).toBe("connecting");
    expect(result.current.isChecking).toBe(true);

    await act(async () => {});

    expect(result.current.status).toBe("connected");
    expect(result.current.version).toBe("1.52.0");
    expect(result.current.error).toBeNull();
    expect(result.current.lastChecked).toBe("t-checked");
    // A successful HTTP response counts as a successful check.
    expect(result.current.lastSuccessfulCheck).toBe("t-checked");
    expect(result.current.isChecking).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/council/claude-code/status",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("reports disconnected with the real error when the API returns disconnected", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        installed: true,
        usable: false,
        authenticated: false,
        version: "1.52.0",
        error: "spawn claude ENOENT",
        lastCheckedAt: "t-2",
      }),
    );
    const { result } = renderHook(() => useClaudeCodeStatus({ intervalMs: 999_999_999 }));

    await act(async () => {});

    expect(result.current.status).toBe("disconnected");
    expect(result.current.version).toBe("1.52.0");
    expect(result.current.error).toBe("spawn claude ENOENT");
    expect(result.current.lastSuccessfulCheck).toBeNull();
  });

  it("reports disconnected on transport failure and never fabricates connected", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    const { result } = renderHook(() => useClaudeCodeStatus({ intervalMs: 999_999_999 }));

    await act(async () => {});

    expect(result.current.status).toBe("disconnected");
    expect(result.current.error).toBe("network down");
    expect(result.current.lastSuccessfulCheck).toBeNull();
  });

  it("refetch re-runs the check and auto-recovers on the next poll", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ installed: true, usable: true, authenticated: true, lastCheckedAt: "t-1" }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ installed: true, usable: false, error: "timeout", lastCheckedAt: "t-2" }),
      );
    const { result } = renderHook(() => useClaudeCodeStatus({ intervalMs: 999_999_999 }));

    await act(async () => {});
    expect(result.current.status).toBe("connected");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.refetch();
    });

    expect(result.current.status).toBe("disconnected");
    expect(result.current.error).toBe("timeout");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
