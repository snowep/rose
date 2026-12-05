"use client";

import { AgentCard } from "@/components/molecules/AgentCard";
import type { Division, Specialist } from "@/domains/divisions/types";
import { DIVISIONS } from "@/domains/divisions/types";
import { Avatar, Box, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const OfficeContainer = styled(Box)(({ theme }) => ({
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
  alignItems: "flex-start",
  paddingBottom: theme.spacing(2),
  borderBottom: `1px solid ${theme.palette.divider}`,
}));

const DivisionHeader = styled(Box)<{ $color: string }>(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(2),
  paddingRight: theme.spacing(2),
  borderRight: `1px solid ${theme.palette.divider}`,
}));

const AccentBar = styled(Box)<{ $color: string }>(({ $color }) => ({
  width: 4,
  height: 48,
  borderRadius: 2,
  backgroundColor: $color,
}));

const HeadAvatar = styled(Avatar)<{ $color: string }>(({ theme, $color }) => ({
  width: 48,
  height: 48,
  fontSize: "1.25rem",
  fontWeight: 600,
  backgroundColor: $color,
  color: "#000000",
  border: `2px solid ${theme.palette.divider}`,
}));

const MetricsRow = styled(Box)(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(3),
  flexWrap: "wrap",
  marginTop: theme.spacing(2),
}));

const MetricItem = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(0.5),
}));

const SpecialistsGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
  gap: theme.spacing(2),
}));

export interface DivisionOfficeProps {
  division: Division;
  head: Specialist;
  specialists: Specialist[];
  onSpecialistClick?: (specialist: Specialist) => void;
}

export function DivisionOffice({
  division,
  head,
  specialists,
  onSpecialistClick,
}: DivisionOfficeProps) {
  const meta = DIVISIONS[division.id];
  const color = meta?.color || division.color;

  const availableCount = specialists.filter((s) => s.status === "available").length;
  const busyCount = specialists.filter((s) => s.status === "busy").length;
  const blockedCount = specialists.filter((s) => s.status === "blocked").length;

  return (
    <OfficeContainer>
      <HeaderSection>
        <DivisionHeader $color={color}>
          <AccentBar $color={color} />
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 600 }}>
              {division.name} Division
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {meta?.description ?? division.charter.slice(0, 100)}
            </Typography>
          </Box>
        </DivisionHeader>

        <Box style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 1 }}>
          <HeadAvatar $color={color}>{head.title.split(" ")[0]?.[0] ?? "?"}</HeadAvatar>
          <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>
            Division Head
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 500, textAlign: "center" }}>
            {head.title}
          </Typography>
        </Box>
      </HeaderSection>

      <MetricsRow>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }} color={color}>
            {specialists.length + 1}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Total Specialists
          </Typography>
        </MetricItem>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }} color="success.main">
            {availableCount}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Available
          </Typography>
        </MetricItem>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }} color="warning.main">
            {busyCount}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Busy
          </Typography>
        </MetricItem>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }} color="error.main">
            {blockedCount}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Blocked
          </Typography>
        </MetricItem>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {division.activeTaskCount}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Active Tasks
          </Typography>
        </MetricItem>
        <MetricItem>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {division.capacity}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Capacity
          </Typography>
        </MetricItem>
      </MetricsRow>

      <Box>
        <Typography variant="h6" sx={{ fontWeight: 600 }} gutterBottom>
          Specialist Roster
        </Typography>
        <SpecialistsGrid>
          {[head, ...specialists].map((specialist) => (
            <div key={specialist.id}>
              <AgentCard specialist={specialist} onClick={() => onSpecialistClick?.(specialist)} />
            </div>
          ))}
        </SpecialistsGrid>
      </Box>
    </OfficeContainer>
  );
}
