"use client";

import { CouncilChamber } from "@/components/organisms/CouncilChamber";
import type { CouncilMember } from "@/domains/council/types";
import {
  Add as AddIcon,
  Cancel as CancelIcon,
  People as PeopleIcon,
  PlayCircle as PlayCircleIcon,
  Schedule as ScheduleIcon,
  Visibility as VisibilityIcon,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormHelperText,
  InputLabel,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

interface CouncilSession {
  id: string;
  type: "initial-founder-seating" | "ordinary";
  status: "scheduled" | "active" | "closed" | "cancelled";
  quorum: number;
  quorumAchieved: boolean;
  agenda: Array<{ id: string; title: string; status: string }>;
  participants: Array<{ actorId: string; actorType: string }>;
  createdAt: string;
}

interface Candidate {
  id: string;
  agentId: string;
  proposedSeat: number;
  proposedRole: string;
  status: "nominated" | "under_evaluation" | "approved" | "rejected" | "appointed" | "withdrawn";
  founderApprovals: string[];
  approvalsRequired: number;
  createdAt: string;
}

async function fetchJson<T = unknown>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.statusText}`);
  return res.json();
}

async function postJson(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to POST ${path}: ${res.statusText}`);
  return res.json();
}

async function putJson(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to PUT ${path}: ${res.statusText}`);
  return res.json();
}

function isMemberActive(member: CouncilMember): boolean {
  return !member.termEnd;
}

export default function CouncilPage() {
  const [members, setMembers] = useState<CouncilMember[]>([]);
  const [sessions, setSessions] = useState<CouncilSession[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<CouncilSession | null>(null);
  const [nominationOpen, setNominationOpen] = useState(false);
  const [nomForm, setNomForm] = useState({
    agentId: "",
    proposedSeat: "",
    proposedRole: "at-large",
  });
  const [evalOpen, setEvalOpen] = useState<string | null>(null);
  const [evalStatus, setEvalStatus] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        const [membersData, sessionsData, candidatesData] = await Promise.all([
          fetchJson<{ members: CouncilMember[] }>("/api/council/members"),
          fetchJson<{ sessions: CouncilSession[] }>("/api/council/sessions"),
          fetchJson<{ candidates: Candidate[] }>("/api/council/candidates"),
        ]);

        if (!cancelled) {
          setMembers(membersData.members);
          setSessions(sessionsData.sessions);
          setCandidates(candidatesData.candidates);
          const active = sessionsData.sessions.find((s) => s.status === "active") ?? null;
          setActiveSession(active);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeMembers = members.filter(isMemberActive);
  const activeFounders = activeMembers.filter((m) => m.role === "permanent-founder").length;
  const occupiedSeats = activeMembers.length;
  const vacantSeats = 11 - occupiedSeats;
  const normalQuorum = 6;
  const quorumAchieved = occupiedSeats >= normalQuorum;

  const isInitialSeatingSession =
    activeSession?.type === "initial-founder-seating" && activeSession.status === "active";

  const nonWithdrawnCandidates = candidates.filter((c) => c.status !== "withdrawn");

  const handleStartSession = async () => {
    try {
      const sessionId = crypto.randomUUID();
      const now = new Date().toISOString();
      const data = (await postJson("/api/council/sessions", {
        sessionType: "initial-founder-seating",
        sessionId,
        agenda: [
          {
            id: "1",
            sessionId,
            title: "Candidate nominations",
            description: "Nominate candidates for vacant Council seats",
            proposerId: activeMembers.find((m) => m.role === "permanent-founder")?.agentId ?? "",
            status: "pending",
            order: 1,
            createdAt: now,
          },
          {
            id: "2",
            sessionId,
            title: "Candidate evaluation",
            description: "Evaluate nominated candidates against Council criteria",
            proposerId: activeMembers.find((m) => m.role === "permanent-founder")?.agentId ?? "",
            status: "pending",
            order: 2,
            createdAt: now,
          },
          {
            id: "3",
            sessionId,
            title: "Founder approvals",
            description: "Collect founder votes on approved candidates",
            proposerId: activeMembers.find((m) => m.role === "permanent-founder")?.agentId ?? "",
            status: "pending",
            order: 3,
            createdAt: now,
          },
          {
            id: "4",
            sessionId,
            title: "Appointment decisions",
            description: "Formally appoint approved candidates to Council seats",
            proposerId: activeMembers.find((m) => m.role === "permanent-founder")?.agentId ?? "",
            status: "pending",
            order: 4,
            createdAt: now,
          },
        ],
      })) as { session: CouncilSession };
      setSessions((prev) => [...prev, data.session]);

      // Immediately start the session so it becomes active
      const startedData = (await putJson(`/api/council/sessions/${sessionId}`, {
        action: "start",
      })) as { session: CouncilSession };
      setActiveSession(startedData.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start session");
    }
  };

  const handleCompleteSession = async () => {
    if (!activeSession) return;
    try {
      const data = (await putJson(`/api/council/sessions/${activeSession.id}`, {
        action: "complete",
        quorumAchieved: false,
      })) as { session: CouncilSession };
      setActiveSession(data.session);
      setSessions((prev) => prev.map((s) => (s.id === activeSession!.id ? data.session : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete session");
    }
  };

  const handleNominate = async () => {
    try {
      const nominatorId = activeMembers.find((m) => m.role === "permanent-founder")?.agentId ?? "";
      const data = (await postJson("/api/council/candidates", {
        agentId: nomForm.agentId,
        proposedSeat: parseInt(nomForm.proposedSeat, 10),
        proposedRole: nomForm.proposedRole,
        sessionId: activeSession?.id,
        nominatorId,
      })) as { candidate: Candidate };
      setCandidates((prev) => [...prev, data.candidate]);
      setNominationOpen(false);
      setNomForm({ agentId: "", proposedSeat: "", proposedRole: "at-large" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to nominate candidate");
    }
  };

  const handleEvaluate = async (candidateId: string) => {
    try {
      const data = (await putJson(`/api/council/candidates/${candidateId}`, {
        status: evalStatus,
      })) as { status: Candidate["status"] };
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, status: data.status } : c)),
      );
      setEvalOpen(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate candidate");
    }
  };

  if (loading) {
    return (
      <Box sx={{ py: 4, textAlign: "center" }}>
        <Typography variant="h6">Loading Council Chamber...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ py: 4, textAlign: "center" }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        py: 3,
        display: "flex",
        flexDirection: "column",
        gap: 3,
        minWidth: 0,
        overflowX: "hidden",
        maxWidth: "100vw",
      }}
    >
      <Paper
        sx={{
          p: 2,
          display: "flex",
          alignItems: "center",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography
            variant="subtitle2"
            color="text.secondary"
            sx={{
              textTransform: "uppercase",
              fontWeight: 600,
              letterSpacing: "0.1em",
              mb: 1,
            }}
          >
            Council Session Status
          </Typography>
          <Typography variant="h6" component="h2">
            {isInitialSeatingSession
              ? "Initial Founder Seating Session"
              : activeSession
                ? `Ordinary Council Session (${activeSession.status})`
                : "No Active Session"}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {activeSession?.type === "initial-founder-seating" && activeSession.status !== "active"
              ? "The four founders cannot meet the ordinary quorum of six. Use an Initial Founder Seating Session to appoint new members."
              : activeSession?.type === "ordinary"
                ? `Normal quorum: ${normalQuorum} members required. Currently ${quorumAchieved ? "ACHIEVED" : "NOT ACHIEVED"} (${occupiedSeats} active).`
                : "No session has been convened."}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {!activeSession && (
            <Button
              variant="contained"
              startIcon={<PlayCircleIcon />}
              onClick={handleStartSession}
              disabled={isInitialSeatingSession}
            >
              Start Initial Founder Seating Session
            </Button>
          )}
          {isInitialSeatingSession && (
            <Button
              variant="outlined"
              startIcon={<CancelIcon />}
              onClick={handleCompleteSession}
              color="error"
            >
              Complete Session
            </Button>
          )}
          {isInitialSeatingSession && (
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => setNominationOpen(true)}
            >
              Nominate Candidate
            </Button>
          )}
        </Box>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "1fr 1fr",
            md: "1fr 1fr 1fr 1fr",
          },
          gap: 2,
          mb: 2,
        }}
      >
        <MembershipCard
          title="Permanent Founders"
          count={activeFounders}
          total={4}
          seats="1\u20134"
          icon={<PeopleIcon />}
        />
        <MembershipCard
          title="Vacant Seats"
          count={vacantSeats}
          total={7}
          seats="5\u201311"
          icon={<ScheduleIcon />}
        />
        <MembershipCard
          title="Active Members"
          count={occupiedSeats}
          total={normalQuorum}
          seats="required"
          icon={<VisibilityIcon />}
          achieved={quorumAchieved}
        />
        <MembershipCard
          title="Active Session"
          count={activeSession ? 1 : 0}
          total={1}
          seats={activeSession?.type || "none"}
          icon={<VisibilityIcon />}
          achieved={!!activeSession}
        />
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Box
          sx={{
            width: "100%",
            height: "clamp(420px, calc(100dvh - 260px), 760px)",
            minWidth: 0,
            overflow: "hidden",
          }}
        >
          <CouncilChamber members={members} />
        </Box>

        <Divider sx={{ my: 1 }} />

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" component="h3" sx={{ mb: 2 }}>
            Session Workflow
          </Typography>

          {isInitialSeatingSession ? (
            <>
              <Typography variant="subtitle2" sx={{ mb: 2 }}>
                Founder Approval Status (3 of 4 required)
              </Typography>
              <List>
                {nonWithdrawnCandidates.map((candidate) => (
                  <ListItem key={candidate.id} sx={{ mb: 1 }}>
                    <ListItemIcon>
                      <Chip
                        label={candidate.status}
                        size="small"
                        color={
                          candidate.status === "approved"
                            ? "success"
                            : candidate.status === "rejected"
                              ? "error"
                              : "default"
                        }
                      />
                    </ListItemIcon>
                    <ListItemText
                      primary={`Seat ${candidate.proposedSeat}: ${candidate.agentId}`}
                      secondary={`Founder approvals: ${candidate.founderApprovals.length}/${candidate.approvalsRequired}`}
                    />
                  </ListItem>
                ))}
              </List>
            </>
          ) : activeSession ? (
            <>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Agenda Items
              </Typography>
              <List>
                {activeSession.agenda.map((item) => (
                  <ListItem key={item.id}>
                    <ListItemIcon>
                      <Chip label={item.status} size="small" color="default" />
                    </ListItemIcon>
                    <ListItemText primary={item.title} />
                  </ListItem>
                ))}
              </List>
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No active session. Start an Initial Founder Seating Session to begin the candidate
              appointment workflow.
            </Typography>
          )}
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" component="h3" sx={{ mb: 2 }}>
            Candidates
          </Typography>
          {nonWithdrawnCandidates.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No candidates nominated yet.
            </Typography>
          ) : (
            <List>
              {nonWithdrawnCandidates.map((candidate) => (
                <ListItem key={candidate.id} sx={{ mb: 1 }}>
                  <ListItemIcon>
                    <Avatar>{candidate.agentId.charAt(0).toUpperCase()}</Avatar>
                  </ListItemIcon>
                  <ListItemText
                    primary={candidate.agentId}
                    secondary={`${candidate.proposedSeat} \u2022 ${candidate.proposedRole} \u2022 ${candidate.status}`}
                  />
                  <Chip
                    label={candidate.status}
                    size="small"
                    color={
                      candidate.status === "approved"
                        ? "success"
                        : candidate.status === "rejected"
                          ? "error"
                          : "default"
                    }
                  />
                  {isInitialSeatingSession && candidate.status === "nominated" && (
                    <Button
                      size="small"
                      onClick={() => {
                        setEvalOpen(candidate.id);
                        setEvalStatus(candidate.status);
                      }}
                    >
                      Evaluate
                    </Button>
                  )}
                </ListItem>
              ))}
            </List>
          )}
        </Paper>

        {sessions.length > 1 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" component="h3" sx={{ mb: 2 }}>
              Session History
            </Typography>
            <List>
              {sessions
                .filter((s) => s.status !== "active")
                .map((s: CouncilSession) => (
                  <ListItem key={s.id}>
                    <ListItemText
                      primary={
                        s.type === "initial-founder-seating"
                          ? "Initial Founder Seating Session"
                          : "Ordinary Council Session"
                      }
                      secondary={`${new Date(s.createdAt).toLocaleDateString()} \u2022 ${s.status}`}
                    />
                  </ListItem>
                ))}
            </List>
          </Paper>
        )}
      </Box>

      {nominationOpen && (
        <Dialog
          open={nominationOpen}
          onClose={() => setNominationOpen(false)}
          fullWidth
          maxWidth="sm"
          aria-labelledby="nomination-dialog-title"
        >
          <DialogTitle id="nomination-dialog-title">Nominate Candidate</DialogTitle>
          <DialogContent sx={{ p: 3 }}>
            <TextField
              label="Agent ID"
              value={nomForm.agentId}
              onChange={(e) => setNomForm({ ...nomForm, agentId: e.target.value })}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Proposed Seat"
              type="number"
              value={nomForm.proposedSeat}
              onChange={(e) => setNomForm({ ...nomForm, proposedSeat: e.target.value })}
              fullWidth
              margin="normal"
            />
            <FormControl fullWidth margin="normal">
              <InputLabel>Proposed Role</InputLabel>
              <Select
                value={nomForm.proposedRole}
                onChange={(e) => setNomForm({ ...nomForm, proposedRole: e.target.value })}
              >
                <MenuItem value="at-large">At-Large</MenuItem>
                <MenuItem value="permanent-founder">Permanent Founder</MenuItem>
              </Select>
              <FormHelperText>
                Seats 5\u201311 are at-large; seats 1\u20134 are permanent founders.
              </FormHelperText>
            </FormControl>
          </DialogContent>
          <DialogActions sx={{ justifyContent: "flex-end", gap: 1, p: 1 }}>
            <Button variant="outlined" onClick={() => setNominationOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleNominate}
              disabled={!nomForm.agentId || !nomForm.proposedSeat}
            >
              Nominate
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {evalOpen && (
        <Dialog
          open={evalOpen !== null}
          onClose={() => setEvalOpen(null)}
          fullWidth
          maxWidth="sm"
          aria-labelledby="evaluate-dialog-title"
        >
          <DialogTitle id="evaluate-dialog-title">Evaluate Candidate</DialogTitle>
          <DialogContent sx={{ p: 3 }}>
            <FormControl fullWidth margin="normal">
              <InputLabel>Status</InputLabel>
              <Select value={evalStatus} onChange={(e) => setEvalStatus(e.target.value)}>
                <MenuItem value="under_evaluation">Under Evaluation</MenuItem>
                <MenuItem value="approved">Approved</MenuItem>
                <MenuItem value="rejected">Rejected</MenuItem>
                <MenuItem value="withdrawn">Withdrawn</MenuItem>
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions sx={{ justifyContent: "flex-end", gap: 1, p: 1 }}>
            <Button variant="outlined" onClick={() => setEvalOpen(null)}>
              Cancel
            </Button>
            <Button variant="contained" onClick={() => handleEvaluate(evalOpen!)}>
              Save
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}

function MembershipCard({
  title,
  count,
  total,
  seats,
  icon,
  achieved,
}: {
  title: string;
  count: number;
  total: number;
  seats: string;
  icon: React.ReactNode;
  achieved?: boolean;
}) {
  return (
    <Paper sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        {icon}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            textTransform: "uppercase",
            fontWeight: 600,
            letterSpacing: "0.1em",
          }}
        >
          {title}
        </Typography>
      </Box>
      <Typography variant="h5" component="h3">
        {count}/{total}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Seats {seats}
      </Typography>
      {achieved !== undefined && (
        <Typography
          variant="caption"
          color={achieved ? "success.main" : "error.main"}
          sx={{ fontWeight: 600 }}
        >
          {achieved ? "Quorum achieved" : "Quorum not achieved"}
        </Typography>
      )}
    </Paper>
  );
}
