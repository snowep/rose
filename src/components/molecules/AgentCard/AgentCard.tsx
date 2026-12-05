"use client";

import type { Specialist } from "@/domains/divisions/types";
import { getDivisionAccent } from "@/theme/divisions";
import { Avatar, Box, Chip, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

export interface AgentCardProps {
  specialist: Specialist;
  onClick?: () => void;
  compact?: boolean;
}

const CardContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5),
  minWidth: 140,
  maxWidth: 180,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  transition: "all 150ms cubic-bezier(0.2, 0, 0.2, 1)",
  "&:hover": {
    borderColor: theme.palette.primary.main,
    boxShadow: theme.shadows[3],
  },
}));

const CompactContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  transition: "all 150ms cubic-bezier(0.2, 0, 0.2, 1)",
  "&:hover": {
    borderColor: theme.palette.primary.main,
    boxShadow: theme.shadows[2],
  },
}));

const SpecialistAvatar = styled(Avatar)<{ $color: string }>(({ theme, $color }) => ({
  width: 48,
  height: 48,
  fontSize: "1.125rem",
  fontWeight: 600,
  backgroundColor: $color,
  color: "#000000",
  border: `2px solid ${theme.palette.divider}`,
}));

const CompactAvatar = styled(Avatar)<{ $color: string }>(({ theme, $color }) => ({
  width: 36,
  height: 36,
  fontSize: "0.875rem",
  fontWeight: 600,
  backgroundColor: $color,
  color: "#000000",
  border: `2px solid ${theme.palette.divider}`,
}));

const StatusDot = styled(Box)<{ $status: Specialist["status"] }>(({ theme, $status }) => ({
  width: 8,
  height: 8,
  borderRadius: "50%",
  marginTop: -6,
  marginLeft: 30,
  backgroundColor:
    $status === "available"
      ? theme.palette.success.main
      : $status === "busy"
        ? theme.palette.warning.main
        : $status === "blocked"
          ? theme.palette.error.main
          : theme.palette.text.disabled,
  boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
}));

const DivisionChip = styled(Chip)<{ $color: string; $text: string }>(({ $color, $text }) => ({
  fontSize: "0.625rem",
  height: 20,
  fontWeight: 600,
  backgroundColor: `${$color}20`,
  color: $text,
  borderColor: $color,
}));

export function AgentCard({ specialist, onClick, compact = false }: AgentCardProps) {
  const accent = getDivisionAccent(specialist.divisionId);
  const divisionColor = accent.color;
  const initials = specialist.title
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (compact) {
    return (
      <CompactContainer onClick={onClick} role="button" tabIndex={0}>
        <CompactAvatar $color={divisionColor}>{initials}</CompactAvatar>
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            {specialist.title}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap>
            {specialist.role}
          </Typography>
        </Box>
        <Box style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <StatusDot $status={specialist.status} />
          <DivisionChip
            label={accent.label}
            size="small"
            $color={divisionColor}
            $text={accent.onDark}
          />
        </Box>
      </CompactContainer>
    );
  }

  return (
    <CardContainer onClick={onClick} role="button" tabIndex={0}>
      <Box sx={{ position: "relative" }}>
        <SpecialistAvatar $color={divisionColor}>{initials}</SpecialistAvatar>
        <StatusDot $status={specialist.status} />
      </Box>
      <Box style={{ textAlign: "center" }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
          {specialist.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap>
          {specialist.role}
        </Typography>
      </Box>
      <DivisionChip
        label={accent.label}
        size="small"
        $color={divisionColor}
        $text={accent.onDark}
      />
      <Tooltip
        title={`Capacity: ${specialist.capacity} | Current: ${specialist.currentTaskIds.length}`}
      >
        <Typography variant="caption" color="text.disabled" sx={{ fontFamily: "monospace" }}>
          {specialist.currentTaskIds.length}/{specialist.capacity}
        </Typography>
      </Tooltip>
      {specialist.skills.length > 0 && (
        <Tooltip title={specialist.skills.join(", ")}>
          <Box
            sx={{
              display: "flex",
              gap: 2,
              flexWrap: "wrap",
              justifyContent: "center",
              maxWidth: "100%",
            }}
          >
            {specialist.skills.slice(0, 3).map((skill) => (
              <Chip
                key={skill}
                label={skill}
                size="small"
                variant="outlined"
                sx={{
                  fontSize: "0.5625rem",
                  height: 18,
                  borderColor: "divider",
                  color: "text.secondary",
                }}
              />
            ))}
            {specialist.skills.length > 3 && (
              <Typography variant="caption" color="text.disabled" sx={{ marginTop: 2 }}>
                +{specialist.skills.length - 3}
              </Typography>
            )}
          </Box>
        </Tooltip>
      )}
    </CardContainer>
  );
}
