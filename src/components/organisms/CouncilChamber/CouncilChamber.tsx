"use client";

import { CouncilSeat } from "@/components/atoms/CouncilSeat";
import type { CouncilMember } from "@/domains/council/types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import { Box, Chip, Paper, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const ChamberContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  padding: theme.spacing(3),
  height: "100%",
  overflow: "auto",
}));

const HeaderSection = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  paddingBottom: theme.spacing(2),
  borderBottom: `1px solid ${theme.palette.divider}`,
}));

const SeatsGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
  gap: theme.spacing(2),
  alignItems: "start",
}));

const AgendaSection = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
}));

const AgendaItem = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.default,
  border: `1px solid ${theme.palette.divider}`,
  marginBottom: theme.spacing(1),
}));

interface CouncilChamberProps {
  members: CouncilMember[];
  activeSession?: {
    id: string;
    agenda: { id: string; title: string; status: string }[];
  } | null;
  onSeatClick?: (member: CouncilMember) => void;
}

export function CouncilChamber({ members, activeSession, onSeatClick }: CouncilChamberProps) {
  const memberBySeat = new Map(members.map((m) => [m.seat, m]));

  return (
    <ChamberContainer>
      <HeaderSection>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 600 }}>
            Council Chamber
          </Typography>
          <Typography variant="body2" color="text.secondary">
            11 seats &middot; Quorum: 7 &middot;{" "}
            {activeSession ? "Session Active" : "No Active Session"}
          </Typography>
        </Box>
        <Box style={{ display: "flex", gap: 2, alignItems: "center" }}>
          <Typography variant="caption" color="text.secondary">
            {members.length}/11 Seats Occupied
          </Typography>
        </Box>
      </HeaderSection>

      <SeatsGrid>
        {COUNCIL_SEATS.map((seatNumber) => {
          const member = memberBySeat.get(seatNumber) ?? null;
          const isPermanent = PERMANENT_FOUNDER_SEATS.includes(seatNumber);

          return (
            <div key={seatNumber}>
              <CouncilSeat
                member={member}
                seat={seatNumber}
                isPermanent={isPermanent}
                onClick={() => member && onSeatClick?.(member)}
              />
            </div>
          );
        })}
      </SeatsGrid>

      {activeSession && activeSession.agenda.length > 0 && (
        <AgendaSection>
          <Typography variant="h6" sx={{ fontWeight: 600 }} gutterBottom>
            Active Agenda
          </Typography>
          {activeSession.agenda.map((item) => (
            <AgendaItem key={item.id}>
              <Chip
                label={item.status.toUpperCase()}
                size="small"
                variant="outlined"
                sx={{
                  borderColor: "divider",
                  color: "text.secondary",
                  minWidth: 80,
                }}
              />
              <Typography variant="body2" style={{ flex: 1 }}>
                {item.title}
              </Typography>
            </AgendaItem>
          ))}
        </AgendaSection>
      )}
    </ChamberContainer>
  );
}
