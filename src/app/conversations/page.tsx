"use client";

import AppShell from "@/components/organisms/AppShell";
import { Add as AddIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface Conversation {
  id: string;
  type: "direct" | "council-wide";
  title: string;
  ownerId: string;
  status: "active" | "closed" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

interface OccupiedMember {
  seat: number;
  name: string;
  title: string;
  role: "chair" | "at-large";
  agentId: string;
}

export default function ConversationsPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [occupiedMembers, setOccupiedMembers] = useState<OccupiedMember[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [newConversation, setNewConversation] = useState({
    type: "direct" as "direct" | "council-wide",
    title: "",
    initialMessage: "",
    memberId: "",
  });

  useEffect(() => {
    fetchConversations();
    fetchOccupiedMembers();
  }, []);

  const fetchOccupiedMembers = async () => {
    setLoadingMembers(true);
    try {
      const res = await fetch(`/api/council/members/occupied`);
      if (!res.ok) throw new Error("Failed to fetch occupied members");
      const data = await res.json();
      setOccupiedMembers(data.members || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchConversations = async () => {
    setLoadingConversations(true);
    try {
      const res = await fetch(`/api/council/conversations`);
      if (!res.ok) throw new Error("Failed to fetch conversations");
      const data = await res.json();
      setConversations(data.conversations || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoadingConversations(false);
    }
  };

  const handleCreateConversation = async () => {
    try {
      const res = await fetch("/api/council/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newConversation.type,
          title: newConversation.title,
          initialMessage: newConversation.initialMessage,
          memberId: newConversation.type === "direct" ? newConversation.memberId : undefined,
        }),
      });

      if (!res.ok) throw new Error("Failed to create conversation");
      const data = await res.json();
      router.push(`/conversations/${data.conversation.id}`);
    } catch (e) {
      console.error("Failed to create conversation:", e);
    } finally {
      setOpenDialog(false);
      setNewConversation({
        type: "direct",
        title: "",
        initialMessage: "",
        memberId: "",
      });
    }
  };

  if (loadingConversations || loadingMembers) {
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

  return (
    <AppShell>
      <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Typography variant="h4">Conversations</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
            New Conversation
          </Button>
        </Box>

        {error && (
          <Typography color="error" sx={{ mb: 2 }}>
            {error}
          </Typography>
        )}

        {conversations.length === 0 ? (
          <Typography variant="body1" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
            No conversations yet. Create a new conversation to get started.
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {conversations.map((conv) => (
              <Card
                key={conv.id}
                onClick={() => router.push(`/conversations/${conv.id}`)}
                sx={{ cursor: "pointer", "&:hover": { boxShadow: 3 } }}
              >
                <CardContent>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      mb: 1,
                    }}
                  >
                    <Typography variant="h6">
                      {conv.title ||
                        (conv.type === "council-wide" ? "Council Discussion" : "Direct Message")}
                    </Typography>
                    <Chip
                      label={conv.type}
                      size="small"
                      color={conv.type === "council-wide" ? "secondary" : "primary"}
                      variant="outlined"
                    />
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Started {new Date(conv.createdAt).toLocaleDateString()}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Status: {conv.status}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </Box>

      {/* Create Conversation Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Conversation</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <FormControl fullWidth>
            <InputLabel>Type</InputLabel>
            <Select
              label="Type"
              value={newConversation.type}
              onChange={(e) =>
                setNewConversation({
                  ...newConversation,
                  type: e.target.value as "direct" | "council-wide",
                })
              }
            >
              <MenuItem value="direct">Direct Message</MenuItem>
              <MenuItem value="council-wide">Council-wide Discussion</MenuItem>
            </Select>
          </FormControl>

          <TextField
            label="Title"
            value={newConversation.title}
            onChange={(e) => setNewConversation({ ...newConversation, title: e.target.value })}
            placeholder="Conversation title"
          />

          {newConversation.type === "direct" && (
            <FormControl fullWidth>
              <InputLabel>Member</InputLabel>
              <Select
                label="Member"
                value={newConversation.memberId}
                onChange={(e) =>
                  setNewConversation({ ...newConversation, memberId: e.target.value as string })
                }
              >
                {occupiedMembers.map((member) => (
                  <MenuItem key={member.agentId} value={member.agentId}>
                    <Box sx={{ display: "flex", flexDirection: "column" }}>
                      <Typography variant="body2" sx={{ fontWeight: "bold" }}>
                        {member.name} - Seat {member.seat}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {member.title}
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <TextField
            label="Initial Message (optional)"
            value={newConversation.initialMessage}
            onChange={(e) =>
              setNewConversation({ ...newConversation, initialMessage: e.target.value })
            }
            multiline
            rows={3}
            placeholder="Would you like to start with an initial message?"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateConversation}>
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}
