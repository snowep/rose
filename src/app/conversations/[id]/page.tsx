"use client";

import { resolveSenderName } from "@/domains/council/identity";
import { useConversation, useExecutions } from "@/hooks/useConversation";
import {
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  InputBase,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { notFound } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface DiscussionState {
  conversationId: string;
  status: "pending" | "running" | "completed" | "cancelled" | "failed";
  currentTurn: number;
  maxTurns: number;
  participantActorIds: string[];
  currentSpeakerIndex: number;
  startedAt?: Date;
  completedAt?: Date;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

function ConversationPageContent({ conversationId }: { conversationId: string }) {
  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [discussionState, setDiscussionState] = useState<DiscussionState | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch conversation data
  const fetchRequest = useConversation(conversationId);

  // Fetch executions for this conversation
  const { executions, cancelExecution, retryExecution, refreshingExecution } =
    useExecutions(conversationId);

  // Fetch discussion state
  useEffect(() => {
    if (!conversationId) return;
    fetch(`/api/council/discussions?conversationId=${conversationId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.state) {
          setDiscussionState(data.state);
        } else {
          setDiscussionState(null);
        }
      })
      .catch(() => setDiscussionState(null));
  }, [conversationId]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [fetchRequest.messages]);

  // Refresh messages after sending (polling)
  useEffect(() => {
    if (fetchRequest.error) return;
    const interval = setInterval(() => {
      fetchRequest.refreshMessages();
    }, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, fetchRequest.refreshMessages, fetchRequest.error]);

  if (fetchRequest.loading && !fetchRequest.conversation) {
    return (
      <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
        <Skeleton variant="text" width="60%" height={28} sx={{ mb: 1 }} />
        <Skeleton variant="rounded" width={200} height={22} sx={{ mb: 2 }} />
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {Array.from({ length: 4 }, (_, i) => (
            <Box
              key={i}
              sx={{ display: "flex", flexDirection: i % 2 === 0 ? "row" : "row-reverse", gap: 1 }}
            >
              <Skeleton variant="circular" width={40} height={40} />
              <Skeleton variant="rounded" width={i % 2 === 0 ? "55%" : "45%"} height={64} />
            </Box>
          ))}
        </Box>
      </Box>
    );
  }

  if (!fetchRequest.conversation) {
    if (fetchRequest.error) {
      notFound();
    }
    return null;
  }

  const conversation = fetchRequest.conversation;
  const messages = fetchRequest.messages;
  const participants = fetchRequest.participants;

  const getSenderInfo = (senderId: string, senderType: string) => {
    const info = resolveSenderName(
      senderId,
      senderType as "owner" | "council_member" | "system",
      participants,
    );
    return {
      name: info.name,
      isOwner: info.isOwner,
      isSystem: senderType === "system",
      seat: info.seat,
      agentId: info.agentId,
    };
  };

  const handleSend = async () => {
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      await fetchRequest.addMessage(newMessage);
      setNewMessage("");
      // Refresh immediately after sending to show the new message
      await fetchRequest.refreshMessages();
    } catch (e) {
      console.error("Failed to send message:", e);
    } finally {
      setIsSending(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "success";
      case "failed":
        return "error";
      case "running":
        return "warning";
      case "cancelled":
        return "info";
      default:
        return "default";
    }
  };

  // Get active discussion for this conversation
  const activeDiscussion =
    discussionState?.conversationId === conversationId ? discussionState : null;

  // Get failed executions for retry display
  const failedExecutions = executions.filter((e) => e.status === "failed");

  // Calculate speaker identity
  const getCurrentSpeaker = () => {
    if (!activeDiscussion?.participantActorIds?.length) return null;
    const index =
      activeDiscussion.currentSpeakerIndex % activeDiscussion.participantActorIds.length;
    const speakerAgentId = activeDiscussion.participantActorIds[index];
    if (!speakerAgentId) return null;
    const identity = getSenderInfo(speakerAgentId, "council_member");
    return identity;
  };

  const handleStartDiscussion = async () => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, action: "start" }),
    });
    if (res.ok) setDiscussionState((prev) => ({ ...prev, status: "running" }) as DiscussionState);
  };

  const handleCancelDiscussion = async () => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, action: "cancel" }),
    });
    if (res.ok) setDiscussionState((prev) => ({ ...prev, status: "cancelled" }) as DiscussionState);
  };

  const handleRestartDiscussion = async () => {
    const res = await fetch("/api/council/discussions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, action: "restart" }),
    });
    if (res.ok) setDiscussionState((prev) => ({ ...prev, status: "pending" }) as DiscussionState);
  };

  return (
    <>
      <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
        <Paper
          sx={{
            display: "flex",
            flexDirection: "column",
            height: "calc(100vh - 100px)",
            p: 2,
          }}
        >
          <Typography variant="h6" component="h1" sx={{ mb: 1 }}>
            {conversation.title ||
              (conversation.type === "direct" ? "Direct Message" : "Council Discussion")}
          </Typography>

          <Chip
            label={`${conversation.type.toUpperCase()} • ${conversation.status.toUpperCase()}`}
            size="small"
            color={conversation.status === "active" ? "primary" : "default"}
            sx={{ mb: 1 }}
          />

          {/* Discussion controls for council-wide */}
          {conversation.type === "council-wide" && activeDiscussion && (
            <>
              <Divider sx={{ my: 1 }}>Discussion</Divider>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Status:</strong>{" "}
                  <Chip
                    label={activeDiscussion.status}
                    size="small"
                    color={
                      getStatusColor(activeDiscussion.status) as
                        "success" | "error" | "warning" | "info" | "default"
                    }
                    sx={{ textTransform: "capitalize" }}
                  />
                </Typography>
                <Typography variant="body2">
                  <strong>Turn:</strong> {activeDiscussion.currentTurn}/{activeDiscussion.maxTurns}
                </Typography>
                {getCurrentSpeaker() && activeDiscussion.status === "running" && (
                  <Typography variant="body2">
                    <strong>Current Speaker:</strong> {getCurrentSpeaker()!.name}
                  </Typography>
                )}
                {activeDiscussion.failureReason && (
                  <Typography variant="body2" color="error">
                    <strong>Failure:</strong> {activeDiscussion.failureReason}
                  </Typography>
                )}
              </Box>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                {activeDiscussion.status === "pending" && (
                  <Button variant="contained" onClick={handleStartDiscussion}>
                    Start Discussion
                  </Button>
                )}
                {activeDiscussion.status === "running" && (
                  <Button variant="outlined" color="error" onClick={handleCancelDiscussion}>
                    Cancel Discussion
                  </Button>
                )}
                {activeDiscussion.status === "failed" && (
                  <Button variant="contained" onClick={handleRestartDiscussion}>
                    Restart Discussion
                  </Button>
                )}
              </Stack>
              <Divider sx={{ my: 1 }} />
            </>
          )}

          {/* Execution failures with retry */}
          {failedExecutions.length > 0 && (
            <>
              <Divider sx={{ my: 1 }}>Failed Executions</Divider>
              <Box sx={{ mb: 2 }}>
                {failedExecutions.map((exec) => (
                  <Box
                    key={exec.executionId}
                    sx={{
                      p: 1.5,
                      backgroundColor: "error.light",
                      borderRadius: 1,
                      mb: 1,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      <strong>Execution failed:</strong>{" "}
                      {exec.errorMessage || exec.errorType || "Unknown error"}
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<RefreshIcon />}
                      onClick={() => retryExecution(exec.executionId)}
                      disabled={refreshingExecution === exec.executionId}
                    >
                      Retry
                    </Button>
                  </Box>
                ))}
              </Box>
            </>
          )}

          <Box sx={{ flex: 1, overflow: "auto", mb: 2 }}>
            {messages.length === 0 ? (
              <Box
                sx={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  textAlign: "center",
                  py: 4,
                }}
              >
                <Typography variant="h6" component="p" gutterBottom>
                  No messages yet
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400 }}>
                  Send the first message below
                  {conversation.type === "council-wide" ? " or start a Council discussion." : "."}
                </Typography>
              </Box>
            ) : (
              messages
                .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                .map((msg) => {
                  const sender = getSenderInfo(msg.senderId, msg.senderType);
                  const isOwnMessage = sender.isOwner;

                  return (
                    <Box
                      key={msg.id}
                      sx={{
                        mb: 2,
                        display: "flex",
                        flexDirection: isOwnMessage ? "row-reverse" : "row",
                        alignItems: "flex-start",
                        gap: 1,
                      }}
                    >
                      <Avatar
                        sx={{
                          bgcolor: isOwnMessage ? "primary.main" : "background.elevated",
                          color: isOwnMessage ? "primary.contrastText" : "text.primary",
                        }}
                      >
                        {isOwnMessage ? "Y" : sender.name.charAt(0)}
                      </Avatar>
                      <Paper
                        sx={{
                          p: 1.5,
                          backgroundColor: isOwnMessage ? "primary.dark" : "background.paper",
                          border: "1px solid",
                          borderColor: isOwnMessage ? "transparent" : "divider",
                          borderRadius: 2,
                          maxWidth: "70%",
                        }}
                      >
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: isOwnMessage ? "bold" : "normal",
                            mb: 0.5,
                          }}
                        >
                          {sender.name}
                          {!sender.isSystem && sender.seat && (
                            <span style={{ fontSize: "0.75rem", opacity: 0.7 }}>
                              {" "}
                              — Seat {sender.seat}
                            </span>
                          )}
                        </Typography>
                        <Typography variant="body2">{msg.content}</Typography>
                        {msg.messageType === "execution" && (
                          <Chip
                            label="Execution"
                            size="small"
                            variant="outlined"
                            sx={{ mt: 0.5, fontSize: "0.7rem" }}
                          />
                        )}
                      </Paper>
                    </Box>
                  );
                })
            )}
            <div ref={messagesEndRef} />
          </Box>

          {/* Active Executions */}
          {executions.filter((e) => e.status === "running" || e.status === "queued").length > 0 && (
            <>
              <Divider sx={{ my: 1 }}>Active Executions</Divider>
              <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }}>
                {executions
                  .filter((e) => e.status !== "completed" && e.status !== "cancelled")
                  .map((exec) => (
                    <Chip
                      key={exec.executionId}
                      label={`Execution ${exec.status} • ${exec.durationMs ? `${exec.durationMs}ms` : "pending"}`}
                      color={
                        getStatusColor(exec.status) as
                          "success" | "error" | "warning" | "info" | "default"
                      }
                      variant="outlined"
                      deleteIcon={<CancelIcon />}
                      onDelete={() => cancelExecution(exec.executionId)}
                      sx={{ cursor: "pointer" }}
                    />
                  ))}
              </Stack>
            </>
          )}

          <Divider sx={{ mb: 2 }} />

          {/* Message Input */}
          <Box sx={{ display: "flex", gap: 1 }}>
            <InputBase
              placeholder="Type a message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              disabled={isSending}
              sx={{ flex: 1 }}
            />
            <Button
              variant="contained"
              onClick={handleSend}
              disabled={!newMessage.trim() || isSending}
              startIcon={<SendIcon />}
            >
              Send
            </Button>
          </Box>
        </Paper>
      </Box>
    </>
  );
}

export default function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const [conversationId, setConversationId] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => setConversationId(p.id));
  }, [params]);

  if (!conversationId) {
    return (
      <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
        <Skeleton variant="text" width="60%" height={28} sx={{ mb: 1 }} />
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
          {Array.from({ length: 3 }, (_, i) => (
            <Box
              key={i}
              sx={{ display: "flex", flexDirection: i % 2 === 0 ? "row" : "row-reverse", gap: 1 }}
            >
              <Skeleton variant="circular" width={40} height={40} />
              <Skeleton variant="rounded" width={i % 2 === 0 ? "55%" : "45%"} height={64} />
            </Box>
          ))}
        </Box>
      </Box>
    );
  }

  return <ConversationPageContent conversationId={conversationId} />;
}
