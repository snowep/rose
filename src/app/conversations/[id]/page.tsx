"use client";

import AppShell from "@/components/organisms/AppShell";
import { useConversation, useExecutions } from "@/hooks/useConversation";
import { Cancel as CancelIcon, Send as SendIcon } from "@mui/icons-material";
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  InputBase,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { notFound } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface ConversationPageProps {
  params: { id: string };
}

export default function ConversationPage({ params }: ConversationPageProps) {
  const conversationId = params.id;
  const [newMessage, setNewMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch conversation data
  const fetchRequest = useConversation(conversationId);

  // Fetch executions for this conversation
  const { executions, cancelExecution } = useExecutions(conversationId);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [fetchRequest.messages]);

  if (fetchRequest.loading && !fetchRequest.conversation) {
    return (
      <AppShell>
        <Box
          sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}
        >
          <CircularProgress />
        </Box>
      </AppShell>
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
    if (senderType === "owner") {
      return { name: "You", isOwner: true, avatar: null };
    }
    const participant = participants.find(
      (p) => p.actorId === senderId && p.actorType === "council_member",
    );
    if (participant) {
      const seatNum = participant.id; // Would need to map to seat
      return { name: `Member ${seatNum?.slice(-4) || "?"}`, isOwner: false, avatar: null };
    }
    return { name: senderId, isOwner: false, avatar: null };
  };

  const handleSend = async () => {
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      await fetchRequest.addMessage(newMessage);
      setNewMessage("");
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

  return (
    <AppShell>
      <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
        <Paper
          sx={{
            display: "flex",
            flexDirection: "column",
            height: "calc(100vh - 100px)",
            p: 2,
          }}
        >
          <Typography variant="h6" sx={{ mb: 1 }}>
            {conversation.title ||
              (conversation.type === "direct" ? "Direct Message" : "Council Discussion")}
          </Typography>

          <Chip
            label={`${conversation.type.toUpperCase()} • ${conversation.status.toUpperCase()}`}
            size="small"
            color={conversation.status === "active" ? "primary" : "default"}
            sx={{ mb: 1 }}
          />

          <Box sx={{ flex: 1, overflow: "auto", mb: 2 }}>
            {messages.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ py: 2, textAlign: "center" }}
              >
                No messages yet. Start a conversation!
              </Typography>
            ) : (
              messages.map((msg) => {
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
                    <Avatar sx={{ bgcolor: isOwnMessage ? "primary.main" : "grey.300" }}>
                      {isOwnMessage ? "Y" : sender.name.charAt(0)}
                    </Avatar>
                    <Paper
                      sx={{
                        p: 1.5,
                        backgroundColor: isOwnMessage ? "primary.light" : "grey.50",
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
              startIcon={isSending ? <CircularProgress size={20} /> : <SendIcon />}
            >
              Send
            </Button>
          </Box>
        </Paper>
      </Box>
    </AppShell>
  );
}
