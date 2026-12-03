"use client";

import type { CouncilMember } from "@/domains/council/types";
import { Circle } from "@mui/icons-material";
import { Avatar, Box, Chip, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export interface CouncilSeatProps {
  member: CouncilMember | null;
  seat: number;
  isPermanent: boolean;
  votingState?: "yes" | "no" | "abstain" | "pending";
  presence?: "present" | "absent" | "speaking";
  onClick?: () => void;
}

const SeatContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5),
  minWidth: 120,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  transition: "all 150ms cubic-bezier(0.2, 0, 0.2, 1)",
  "&:hover": {
    borderColor: theme.palette.primary.main,
    boxShadow: theme.shadows[3],
  },
}));

const SeatNumber = styled(Typography)(({ theme }) => ({
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.75rem",
  fontWeight: 500,
  color: theme.palette.text.secondary,
  textTransform: "uppercase",
  letterSpacing: "0.1em",
}));

const MemberAvatar = styled(Avatar)<{ $isPermanent?: boolean }>(({ theme, $isPermanent }) => ({
  width: 56,
  height: 56,
  fontSize: "1.25rem",
  fontWeight: 600,
  border: $isPermanent
    ? `2px solid ${theme.palette.warning.main}`
    : `2px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
}));

const PresenceDot = styled(Circle)<{ $presence: "present" | "absent" | "speaking" }>(
  ({ theme, $presence }) => ({
    fontSize: "0.75rem",
    marginTop: -8,
    marginLeft: 36,
    color:
      $presence === "present"
        ? theme.palette.success.main
        : $presence === "speaking"
          ? theme.palette.info.main
          : theme.palette.text.disabled,
    boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
  }),
);

const VotingChip = styled(Chip)<{ $vote?: "yes" | "no" | "abstain" | "pending" }>(
  ({ theme, $vote }) => ({
    fontSize: "0.625rem",
    height: 20,
    fontWeight: 600,
    backgroundColor:
      $vote === "yes"
        ? `${theme.palette.success.main}20`
        : $vote === "no"
          ? `${theme.palette.error.main}20`
          : $vote === "abstain"
            ? `${theme.palette.warning.main}20`
            : theme.palette.action.hover,
    color:
      $vote === "yes"
        ? theme.palette.success.main
        : $vote === "no"
          ? theme.palette.error.main
          : $vote === "abstain"
            ? theme.palette.warning.main
            : theme.palette.text.secondary,
    borderColor:
      $vote === "yes"
        ? theme.palette.success.main
        : $vote === "no"
          ? theme.palette.error.main
          : $vote === "abstain"
            ? theme.palette.warning.main
            : theme.palette.divider,
  }),
);

export function CouncilSeat({
  member,
  seat,
  isPermanent,
  votingState,
  presence = "present",
  onClick,
}: CouncilSeatProps) {
  const roleLabels: Record<string, string> = {
    chair: "CHAIR",
    "division-head": "DIV HEAD",
    "at-large": "AT-LARGE",
  };

  const divisionColors: Record<string, string> = {
    engineering: "#00bcd4",
    research: "#8bc34a",
    design: "#ff9800",
    operations: "#f44336",
    strategy: "#9c27b0",
    governance: "#607d8b",
  };

  if (!member) {
    return (
      <SeatContainer onClick={onClick} role="button" tabIndex={0}>
        <SeatNumber>Seat {seat}</SeatNumber>
        <MemberAvatar $isPermanent={isPermanent}>{seat}</MemberAvatar>
        <Chip
          label={roleLabels[getSeatRole(seat)]}
          variant="outlined"
          size="small"
          sx={{ color: "text.secondary", borderColor: "divider" }}
        />
        <Typography variant="caption" color="text.disabled">
          Vacant
        </Typography>
      </SeatContainer>
    );
  }

  const divisionColor = member.divisionId ? divisionColors[member.divisionId] : undefined;

  return (
    <SeatContainer onClick={onClick} role="button" tabIndex={0}>
      <SeatNumber>Seat {seat}</SeatNumber>
      <Box sx={{ position: "relative" }}>
        <MemberAvatar $isPermanent={isPermanent} style={{ backgroundColor: divisionColor }}>
          {member.agentId.charAt(0).toUpperCase()}
        </MemberAvatar>
        <PresenceDot $presence={presence} />
      </Box>
      <Chip
        label={roleLabels[member.role]}
        variant="outlined"
        size="small"
        sx={{
          color: divisionColor ? divisionColor : "text.secondary",
          borderColor: divisionColor ? divisionColor : "divider",
        }}
      />
      {member.divisionId && (
        <Tooltip title={member.divisionId}>
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: divisionColor,
            }}
          />
        </Tooltip>
      )}
      <Typography variant="caption" color="text.secondary" noWrap>
        {member.agentId}
      </Typography>
      {votingState && (
        <VotingChip label={votingState.toUpperCase()} size="small" $vote={votingState} />
      )}
    </SeatContainer>
  );
}

function getSeatRole(seat: number): "chair" | "division-head" | "at-large" {
  if (seat === 1) return "chair";
  if (seat >= 2 && seat <= 7) return "division-head";
  return "at-large";
}
