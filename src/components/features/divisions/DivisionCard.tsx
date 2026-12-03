"use client";

import { Box, Card, CardContent, Link, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

interface DivisionCardProps {
  division: {
    id: string;
    name: string;
    headId: string;
    capacity: number;
    activeTaskCount: number;
    color: string;
  };
  meta: {
    id: string;
    name: string;
    color: string;
    icon: string;
    description: string;
  };
}

const DivisionCardStyled = styled(Card)<{ $color: string }>(({ theme, $color }) => ({
  border: `1px solid ${theme.palette.divider}`,
  borderLeft: `4px solid ${$color}`,
  transition: "all 150ms cubic-bezier(0.2, 0, 0.2, 1)",
  height: "100%",
  "&:hover": {
    borderColor: $color,
    boxShadow: theme.shadows[4],
  },
}));

const DivisionIcon = styled(Box)<{ $color: string }>(({ theme, $color }) => ({
  width: 48,
  height: 48,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: `${$color}20`,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "1.5rem",
  color: $color,
}));

export function DivisionCard({ division, meta }: DivisionCardProps) {
  return (
    <Link href={`/divisions/${division.id}`} style={{ textDecoration: "none" }}>
      <DivisionCardStyled $color={meta.color}>
        <CardContent>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
            <DivisionIcon $color={meta.color}>{meta.icon}</DivisionIcon>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {division.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Division Head: {division.headId}
              </Typography>
            </Box>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {meta.description}
          </Typography>
          <Box sx={{ display: "flex", gap: 2, mt: 2, flexWrap: "wrap" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography variant="caption" color="success.main">
                ●
              </Typography>
              <Typography variant="caption">Specialists: {division.capacity - 1}</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography variant="caption" color="warning.main">
                ●
              </Typography>
              <Typography variant="caption">Active Tasks: {division.activeTaskCount}</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <Typography variant="caption" color="info.main">
                ●
              </Typography>
              <Typography variant="caption">Capacity: {division.capacity}</Typography>
            </Box>
          </Box>
        </CardContent>
      </DivisionCardStyled>
    </Link>
  );
}
