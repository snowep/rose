"use client";

import ConnectionStatus from "@/components/molecules/ConnectionStatus/ConnectionStatus";
import { PageContainer } from "@/components/organisms/PageContainer/PageContainer";
import { useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import { Add as AddIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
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
  role: "permanent-founder" | "at-large";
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
  const { status: connectionStatus } = useClaudeCodeStatus();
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

      if (!res.ok) {
        setError("Failed to create conversation");
        throw new Error("Failed to create conversation");
      }
      const data = await res.json();
      setOpenDialog(false);
      setNewConversation({
        type: "direct",
        title: "",
        initialMessage: "",
        memberId: "",
      });
      router.push(`/conversations/${data.conversation.id}`);
    } catch (e) {
      console.error("Failed to create conversation:", e);
    }
  };

  if (loadingConversations || loadingMembers) {
    return (
      <PageContainer maxWidth={800}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Skeleton variant="text" width={220} height={38} />
          <Skeleton variant="rounded" width={180} height={36} />
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <Box key={i} component={Card}>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 1,
                  }}
                >
                  <Skeleton variant="text" width="55%" height={24} />
                  <Skeleton variant="rounded" width={90} height={22} />
                </Box>
                <Skeleton variant="text" width="35%" height={18} />
                <Skeleton variant="text" width="25%" height={18} />
              </CardContent>
            </Box>
          ))}
        </Box>
      </PageContainer>
    );
  }

  return (
    <>
      <PageContainer maxWidth={800}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Typography variant="h4" component="h1">
              Conversations
            </Typography>
            <ConnectionStatus status={connectionStatus} />
          </Box>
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
          <Box sx={{ py: 6, textAlign: "center" }}>
            <Typography variant="h6" component="p" gutterBottom>
              No conversations yet
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
              Start a direct message with a Council member or open a council-wide discussion.
            </Typography>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenDialog(true)}>
              New Conversation
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {conversations.map((conv) => (
              <Card key={conv.id}>
                <CardActionArea
                  key={conv.id}
                  component="a"
                  href={`/conversations/${conv.id}`}
                  aria-label={
                    conv.title ||
                    (conv.type === "council-wide" ? "Council Discussion" : "Direct Message")
                  }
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
                </CardActionArea>
              </Card>
            ))}
          </Box>
        )}
      </PageContainer>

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
    </>
  );
}
