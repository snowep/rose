"use client";

import ConnectionStatus from "@/components/molecules/ConnectionStatus/ConnectionStatus";
import { PageContainer } from "@/components/organisms/PageContainer/PageContainer";
import { resolveSenderName } from "@/domains/council/identity";
import { useConversation, useDiscussions, useExecutions } from "@/hooks/useConversation";
import { Refresh as RefreshIcon, Send as SendIcon } from "@mui/icons-material";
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

function ConversationPageContent({ conversationId }: { conversationId: string }) {
  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<{ message: string; content: string } | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sentMessageIds = useRef<Set<string>>(new Set());

  // Fetch conversation data (includes Claude Code connection status)
  const fetchRequest = useConversation(conversationId);

  // Fetch executions for this conversation (includes Claude Code connection status)
  const { executions, cancelExecution, retryExecution, refreshingExecution } =
    useExecutions(conversationId);

  // Fetch discussion state via the shared hook (previously unused)
  const {
    discussionState: allDiscussionStates,
    startDiscussion: startDiscussionFn,
    cancelDiscussion: cancelDiscussionFn,
    restartDiscussion: restartDiscussionFn,
  } = useDiscussions(conversationId);

  const activeDiscussion =
    allDiscussionStates.find((d) => d.conversationId === conversationId) ?? null;

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [fetchRequest.messages]);

  // Refresh messages after sending (polling)
  useEffect(() => {
    if (fetchRequest.error) return;
    const interval = setInterval(async () => {
      try {
        await fetchRequest.refreshMessages();
        setRefreshError(null);
      } catch (e) {
        setRefreshError(e instanceof Error ? e.message : "Failed to refresh messages");
      }
    }, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, fetchRequest.refreshMessages, fetchRequest.error]);

  if (fetchRequest.loading && !fetchRequest.conversation) {
    return (
      <PageContainer maxWidth={800}>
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
      </PageContainer>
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

    setSendError(null);
    setRefreshError(null);
    setIsSending(true);
    try {
      const data = await fetchRequest.addMessage(newMessage);
      setNewMessage("");
      sentMessageIds.current.add(data.message.id);
      // Start SSE streaming for the execution if one was dispatched
      if (data.execution) {
        fetchRequest.startStreaming(data.execution.executionId);
      }
      // Refresh immediately after sending to show the new message
      await fetchRequest.refreshMessages();
    } catch (e) {
      setSendError({
        message: e instanceof Error ? e.message : "Failed to send message",
        content: newMessage,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleRetrySend = async () => {
    if (!sendError || isSending) return;

    setSendError(null);
    setRefreshError(null);
    setIsSending(true);
    try {
      const message = await fetchRequest.addMessage(sendError.content);
      setNewMessage("");
      sentMessageIds.current.add(message.id);
      await fetchRequest.refreshMessages();
    } catch (e) {
      setSendError({
        message: e instanceof Error ? e.message : "Failed to send message",
        content: sendError.content,
      });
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
      case "queued":
        return "info";
      case "cancelled":
        return "info";
      default:
        return "default";
    }
  };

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
    try {
      await startDiscussionFn(conversationId);
    } catch (e) {
      console.error("Failed to start discussion:", e);
    }
  };

  const handleCancelDiscussion = async () => {
    try {
      await cancelDiscussionFn(conversationId);
    } catch (e) {
      console.error("Failed to cancel discussion:", e);
    }
  };

  const handleRestartDiscussion = async () => {
    try {
      await restartDiscussionFn(conversationId);
    } catch (e) {
      console.error("Failed to restart discussion:", e);
    }
  };

  return (
    <>
      <PageContainer maxWidth="none" fill>
        <Box
          sx={{
            display: "flex",
            minHeight: 0,
          }}
        >
          <Paper
            sx={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              overflow: "hidden",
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
            <ConnectionStatus status={fetchRequest.claudeCodeStatus} label="Connection" />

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
                    <strong>Turn:</strong> {activeDiscussion.currentTurn}/
                    {activeDiscussion.maxTurns}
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

            {/* All executions: pending/queued, running, completed, failed, cancelled */}
            {executions.length > 0 && (
              <>
                <Divider sx={{ my: 1 }}>Executions</Divider>
                <Box sx={{ mb: 2 }}>
                  {executions.map((exec) => {
                    const labelParts = [
                      `Execution ${exec.executionId.slice(-8)}`,
                      exec.status,
                      exec.durationMs ? `${exec.durationMs}ms` : null,
                      exec.errorMessage ? `— ${exec.errorMessage}` : null,
                    ].filter(Boolean);

                    return (
                      <Box
                        key={exec.executionId}
                        sx={{
                          p: 1.5,
                          borderRadius: 1,
                          mb: 1,
                          border: "1px solid",
                          borderColor: "divider",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                          {labelParts.join(" • ")}
                        </Typography>
                        <Chip
                          label={exec.status}
                          size="small"
                          color={
                            getStatusColor(exec.status) as
                              "success" | "error" | "warning" | "info" | "default"
                          }
                          variant="outlined"
                        />
                        <Box sx={{ display: "flex", gap: 1, ml: 1 }}>
                          {(exec.status === "queued" || exec.status === "running") && (
                            <Button
                              size="small"
                              onClick={() => cancelExecution(exec.executionId)}
                              disabled={refreshingExecution === exec.executionId}
                            >
                              Cancel
                            </Button>
                          )}
                          {exec.status === "failed" && (
                            <Button
                              size="small"
                              startIcon={<RefreshIcon />}
                              onClick={() => retryExecution(exec.executionId)}
                              disabled={refreshingExecution === exec.executionId}
                            >
                              Retry
                            </Button>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </>
            )}

            <Box sx={{ flex: 1, minHeight: 0, overflow: "auto", mb: 2 }}>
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
                [...messages]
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
                            bgcolor: isOwnMessage ? "primary.main" : "background.paper",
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
                            maxWidth: { xs: "92%", sm: "80%", md: "70%" },
                            minWidth: 0,
                            overflowWrap: "anywhere",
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
                          <Typography
                            variant="body2"
                            sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                          >
                            {msg.content}
                          </Typography>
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

              {/* Streaming execution output (incremental chunks from SSE) */}
              {[...fetchRequest.streamingContents.entries()].map(([executionId, content]) => {
                const exec = executions.find((e) => e.executionId === executionId);
                if (!exec) return null;
                const sender = getSenderInfo(exec.memberId, "council_member");
                return (
                  <Box
                    key={`streaming-${executionId}`}
                    sx={{
                      mb: 2,
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 1,
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: "background.paper",
                        color: "text.primary",
                      }}
                    >
                      {sender.name.charAt(0)}
                    </Avatar>
                    <Paper
                      sx={{
                        p: 1.5,
                        backgroundColor: "background.paper",
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 2,
                        maxWidth: { xs: "92%", sm: "80%", md: "70%" },
                        minWidth: 0,
                        overflowWrap: "anywhere",
                        opacity: 0.9,
                      }}
                    >
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: "normal",
                          mb: 0.5,
                          fontStyle: "italic",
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
                      <Typography
                        variant="body2"
                        sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                      >
                        {content}
                      </Typography>
                      <Chip
                        label="Streaming"
                        size="small"
                        variant="outlined"
                        sx={{ mt: 0.5, fontSize: "0.7rem" }}
                      />
                    </Paper>
                  </Box>
                );
              })}
              <div ref={messagesEndRef} />
            </Box>

            <Divider sx={{ mb: 2 }} />

            {/* Failed send: surfaced to the user with retry */}
            {sendError && (
              <Box
                sx={{
                  p: 1,
                  backgroundColor: "error.light",
                  borderRadius: 1,
                  mb: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Typography variant="body2" color="error" sx={{ flex: 1, mr: 1 }}>
                  Failed to send: {sendError.message}
                </Typography>
                <Box sx={{ display: "flex", gap: 1 }}>
                  <Button size="small" onClick={() => setSendError(null)}>
                    Dismiss
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<RefreshIcon />}
                    onClick={handleRetrySend}
                    disabled={isSending}
                  >
                    Retry
                  </Button>
                </Box>
              </Box>
            )}
            {/* Refresh error: separate from send error */}
            {refreshError && !sendError && (
              <Box
                sx={{
                  p: 1,
                  backgroundColor: "warning.light",
                  borderRadius: 1,
                  mb: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Typography variant="body2" color="warning.dark" sx={{ flex: 1, mr: 1 }}>
                  Message sent, but failed to refresh: {refreshError}
                </Typography>
                <Button size="small" onClick={() => setRefreshError(null)}>
                  Dismiss
                </Button>
              </Box>
            )}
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
      </PageContainer>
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
      <PageContainer maxWidth={800}>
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
      </PageContainer>
    );
  }

  return <ConversationPageContent conversationId={conversationId} />;
}
