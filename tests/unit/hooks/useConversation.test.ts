// @vitest-environment jsdom
import { useConversation } from "@/hooks/useConversation";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.spyOn(globalThis, "fetch");

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("useConversation", () => {
  beforeEach(() => {
    fetchMock.mockClear();
  });

  afterEach(() => {
    fetchMock.mockReset();
  });

  it("exposes Claude Code connection status polled from the status endpoint", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          conversation: {
            id: "c-1",
            type: "direct",
            title: "T",
            ownerId: "o",
            status: "active",
            createdAt: "t",
            updatedAt: "t",
            closedAt: null,
          },
          participants: [],
          messages: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          installed: true,
          authenticated: true,
          version: "1.52.0",
          lastCheckedAt: "t-1",
        }),
      );

    const { result } = renderHook(() => useConversation("c-1"));

    expect(result.current.claudeCodeStatus).toBe("connecting");
    await act(async () => {});

    expect(result.current.claudeCodeStatus).toBe("connected");
    expect(result.current.conversation?.id).toBe("c-1");
    expect(fetchMock).toHaveBeenCalledWith("/api/council/conversations?conversationId=c-1");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/council/claude-code/status",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("reports disconnected status when the status endpoint fails", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          conversation: {
            id: "c-1",
            type: "direct",
            title: "T",
            ownerId: "o",
            status: "active",
            createdAt: "t",
            updatedAt: "t",
            closedAt: null,
          },
          participants: [],
          messages: [],
        }),
      )
      .mockRejectedValueOnce(new Error("network down"));

    const { result } = renderHook(() => useConversation("c-1"));

    await act(async () => {});
    expect(result.current.claudeCodeStatus).toBe("disconnected");
    expect(result.current.error).toBe(null); // conversation fetch succeeded; status error is separate
  });

  it("addMessage surfaces the server error instead of a generic message", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          conversation: {
            id: "c-1",
            type: "direct",
            title: "T",
            ownerId: "o",
            status: "active",
            createdAt: "t",
            updatedAt: "t",
            closedAt: null,
          },
          participants: [],
          messages: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ installed: true, usable: true, version: "1.52.0", lastCheckedAt: "t-1" }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Conversation is not active" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const { result } = renderHook(() => useConversation("c-1"));
    await act(async () => {});

    await expect(result.current.addMessage("hello")).rejects.toThrow("Conversation is not active");
  });
});
