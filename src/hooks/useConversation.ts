"use client";

import { useEffect, useState } from "react";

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

  const addMessage = async (content: string) => {
    if (!conversationId) return;

    const res = await fetch(`/api/council/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        senderId: "owner-principal",
        senderType: "owner",
        content,
      }),
    });

    if (!res.ok) throw new Error("Failed to send message");
    const data = await res.json();
    setMessages((prev) => [...prev, data.message]);
    return data.message;
  };

  const refreshMessages = async () => {
    if (!conversationId) return;

    const res = await fetch(`/api/council/conversations/${conversationId}/messages`);
    if (!res.ok) throw new Error("Failed to fetch messages");
    const data = await res.json();
    setMessages(data.messages || []);
  };

  return {
    conversation,
    participants,
    messages,
    loading,
    error,
    addMessage,
    refreshMessages,
  };
}

export function useDiscussions() {
  const [discussions, setDiscussions] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discussionState, setDiscussionState] = useState<
    Array<{
      conversationId: string;
      status: string;
      currentTurn: number;
      maxTurns: number;
      currentSpeakerIndex: number;
      startedAt: Date | null;
      completedAt: Date | null;
      failureReason: string | null;
    }>
  >([]);

  const fetchDiscussions = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/council/discussions");
      if (!res.ok) throw new Error("Failed to fetch discussions");
      const data = await res.json();
      setDiscussions(data.discussions || []);
      setDiscussionState(data.discussions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscussions();
  }, []);

  const startDiscussion = async (conversationId: string, maxTurns?: number) => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, action: "start", maxTurns }),
    });

    if (!res.ok) throw new Error("Failed to start discussion");
  };

  const cancelDiscussion = async (conversationId: string) => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, action: "cancel" }),
    });

    if (!res.ok) throw new Error("Failed to cancel discussion");
  };

  return {
    discussions,
    discussionState,
    loading,
    error,
    fetchDiscussions,
    startDiscussion,
    cancelDiscussion,
  };
}

export function useExecutions(conversationId: string) {
  const [executions, setExecutions] = useState<ExecutionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshingExecution, setRefreshingExecution] = useState<string | null>(null);

  useEffect(() => {
    const fetchExecutions = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/council/executions?conversationId=${conversationId}`);
        if (res.ok) {
          const data = await res.json();
          setExecutions(data.executions || []);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchExecutions();
  }, [conversationId]);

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

  return { executions, loading, cancelExecution, retryExecution, refreshingExecution };
}
