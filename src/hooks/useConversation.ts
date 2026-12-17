"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useClaudeCodeStatus } from "./useClaudeCodeStatus";

export interface Conversation {
  id: string;
  type: "direct" | "council-wide";
  title: string;
  ownerId: string;
  status: "active" | "closed" | "archived";
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}

export interface Participant {
  id: string;
  conversationId: string;
  actorType: "owner" | "council_member" | "system";
  actorId: string;
  joinedAt: Date;
  leftAt: Date | null;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderType: "owner" | "council_member" | "system";
  content: string;
  messageType: "text" | "system" | "execution";
  metadata: Record<string, unknown> | null;
  replyToId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExecutionRecord {
  executionId: string;
  conversationId: string;
  memberId: string;
  triggeringMessageId: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  startedAt: Date | null;
  completedAt: Date | null;
  durationMs: number | null;
  errorMessage: string | null;
  errorType: string | null;
  outputMessageId: string | null;
  timeoutMs?: number;
}

export interface DiscussionState {
  conversationId: string;
  status: string;
  currentTurn: number;
  maxTurns: number;
  currentSpeakerIndex: number;
  participantActorIds?: string[];
  startedAt: Date | null;
  completedAt: Date | null;
  failureReason: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export function useConversation(conversationId: string | null) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!conversationId) return;

    const fetchConversation = async () => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`/api/council/conversations?conversationId=${conversationId}`);
        if (!res.ok) throw new Error("Failed to fetch conversation");
        const data = await res.json();
        setConversation(data.conversation);
        setParticipants(data.participants || []);
        setMessages(data.messages || []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    };

    fetchConversation();
  }, [conversationId]);

  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  const addMessage = async (content: string) => {
    if (!conversationId) return;

    const res = await fetch(`/api/council/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
      }),
    });

    if (!res.ok) {
      let errorMessage = "Failed to send message";
      try {
        const body = await res.json();
        if (body.error) errorMessage = String(body.error);
      } catch {
        // Ignore malformed error bodies; keep the default message.
      }
      throw new Error(errorMessage);
    }
    const data = await res.json();
    setMessages((prev) => [...prev, data.message]);
    return data;
  };

  const refreshMessages = async () => {
    if (!conversationId) return;

    const res = await fetch(`/api/council/conversations/${conversationId}/messages`);
    if (!res.ok) throw new Error("Failed to fetch messages");
    const data = await res.json();
    setMessages(data.messages || []);
  };

  // Streaming state: executionId -> accumulated chunk text
  const [streamingContents, setStreamingContents] = useState<Map<string, string>>(new Map());
  const streamingControllers = useRef<Map<string, AbortController>>(new Map());

  const stopStreaming = useCallback((executionId: string) => {
    const controller = streamingControllers.current.get(executionId);
    if (controller) {
      const es = (controller as { eventSource?: EventSource }).eventSource;
      if (es) {
        es.close();
      }
      streamingControllers.current.delete(executionId);
    }
  }, []);

  const startStreaming = useCallback(
    (executionId: string, onChunk?: (chunk: string) => void) => {
      stopStreaming(executionId);

      const controller = new AbortController();
      streamingControllers.current.set(executionId, controller);

      const eventSource = new EventSource(
        `/api/council/conversations/${conversationId}/executions/${executionId}/stream`,
        { withCredentials: true },
      );

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.isFinal) {
            if (data.chunk) {
              setStreamingContents((prev) => {
                const next = new Map(prev);
                const current = next.get(executionId) ?? "";
                next.set(executionId, current + data.chunk);
                return next;
              });
            }
            stopStreaming(executionId);
            onChunk?.("");
          } else {
            setStreamingContents((prev) => {
              const next = new Map(prev);
              const current = next.get(executionId) ?? "";
              next.set(executionId, current + data.chunk);
              return next;
            });
            onChunk?.(data.chunk);
          }
        } catch {
          // Ignore malformed SSE events.
        }
      };

      eventSource.onerror = () => {
        // Don't close EventSource on error - let browser auto-retry.
        // The onmessage handler will receive events when connection recovers.
        // We only stop streaming if the execution itself is terminal (handled in onmessage).
      };

      (controller as { eventSource?: EventSource }).eventSource = eventSource;
    },
    [conversationId, stopStreaming],
  );

  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const controllers = streamingControllers.current;
      controllers.forEach((controller) => {
        const es = (controller as { eventSource?: EventSource }).eventSource;
        if (es) es.close();
      });
      controllers.clear();
    };
  }, []);

  return {
    conversation,
    participants,
    messages,
    loading,
    error,
    claudeCodeStatus,
    addMessage,
    refreshMessages,
    streamingContents,
    startStreaming,
    stopStreaming,
  };
}

export function useDiscussions(conversationId?: string) {
  const [discussions, setDiscussions] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discussionState, setDiscussionState] = useState<DiscussionState[]>([]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);
  const discussionStateRef = useRef<DiscussionState[]>([]);

  const refreshDiscussions = useCallback(async (cid?: string) => {
    setLoading(true);
    setError(null);

    let data;
    try {
      const url = cid
        ? `/api/council/discussions?conversationId=${encodeURIComponent(cid)}`
        : "/api/council/discussions";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch discussions");
      data = await res.json();

      if (cid) {
        const newState = data.state ? [data.state] : [];
        setDiscussionState(newState);
        discussionStateRef.current = newState;
      } else {
        setDiscussions(data.discussions || []);
        setDiscussionState(data.discussions || []);
        discussionStateRef.current = data.discussions || [];
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }

    return data;
  }, []);

  useEffect(() => {
    cancelledRef.current = false;

    const poll = async () => {
      if (cancelledRef.current) return;

      const result = await refreshDiscussions(conversationId);
      if (cancelledRef.current) return;

      // Use fresh data from the fetch result, not stale captured state
      const currentState = result?.state
        ? [result.state]
        : conversationId
          ? []
          : discussionStateRef.current;

      // Stop polling after terminal states (completed, cancelled, failed)
      const hasTerminalState = currentState.some(
        (d) => d.status === "completed" || d.status === "cancelled" || d.status === "failed",
      );
      if (hasTerminalState && !cancelledRef.current) {
        return;
      }

      const hasActiveDiscussion = currentState.some((d) => d.status === "running");

      if (hasActiveDiscussion && !cancelledRef.current) {
        timerRef.current = setTimeout(poll, 1500);
      }
    };

    poll();

    return () => {
      cancelledRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, refreshDiscussions]);

  const fetchDiscussions = async (cid?: string) => {
    await refreshDiscussions(cid);
  };

  const startDiscussion = async (cid: string, maxTurns?: number) => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: cid, action: "start", maxTurns }),
    });
    if (!res.ok) throw new Error("Failed to start discussion");
    await fetchDiscussions(cid);
  };

  const cancelDiscussion = async (cid: string) => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: cid, action: "cancel" }),
    });
    if (!res.ok) throw new Error("Failed to cancel discussion");
    await fetchDiscussions(cid);
  };

  const restartDiscussion = async (cid: string) => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: cid, action: "restart" }),
    });
    if (!res.ok) throw new Error("Failed to restart discussion");
    await fetchDiscussions(cid);
  };

  return {
    discussions,
    discussionState,
    loading,
    error,
    fetchDiscussions,
    refreshDiscussions,
    startDiscussion,
    cancelDiscussion,
    restartDiscussion,
  };
}

export function useExecutions(conversationId: string) {
  const [executions, setExecutions] = useState<ExecutionRecord[]>([]);
  const [refreshingExecution, setRefreshingExecution] = useState<string | null>(null);

  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);
  const executionsRef = useRef<ExecutionRecord[]>([]);

  const refreshExecutions = useCallback(async () => {
    const res = await fetch(`/api/council/executions?conversationId=${conversationId}`);
    if (res.ok) {
      const data = await res.json();
      const newExecutions = data.executions || [];
      setExecutions(newExecutions);
      executionsRef.current = newExecutions;
    }
  }, [conversationId]);

  useEffect(() => {
    cancelledRef.current = false;

    const poll = async () => {
      if (cancelledRef.current) return;

      await refreshExecutions();

      if (cancelledRef.current) return;

      const hasActiveExecution = executionsRef.current.some(
        (item) => item.status === "queued" || item.status === "running",
      );

      if (hasActiveExecution && !cancelledRef.current) {
        timerRef.current = setTimeout(poll, 1500);
      }
    };

    poll();

    return () => {
      cancelledRef.current = true;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, refreshExecutions]);

  const cancelExecution = async (executionId: string) => {
    try {
      const res = await fetch("/api/council/executions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId, status: "cancelled" }),
      });
      if (res.ok) {
        setExecutions((prev) =>
          prev.map((e) => (e.executionId === executionId ? { ...e, status: "cancelled" } : e)),
        );
      }
    } catch (e) {
      console.error("Failed to cancel execution:", e);
    }
  };

  const retryExecution = async (executionId: string) => {
    setRefreshingExecution(executionId);
    try {
      const res = await fetch(`/api/council/executions/${executionId}/retry`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setExecutions((prev) =>
          prev.map((e) => (e.executionId === executionId ? data.execution : e)),
        );
      }
    } catch (e) {
      console.error("Failed to retry execution:", e);
    } finally {
      setRefreshingExecution(null);
    }
  };

  return {
    executions,
    refreshExecutions,
    cancelExecution,
    retryExecution,
    refreshingExecution,
    claudeCodeStatus,
  };
}
