"use client";

import { Box, Tooltip, Typography } from "@mui/material";

import type { ClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";

interface ConnectionStatusProps {
  status: ClaudeCodeStatus;
  label?: string;
  showLabel?: boolean;
}

const statusColors: Record<Exclude<ClaudeCodeStatus, null>, string> = {
  connected: "success.main",
  disconnected: "error.main",
  connecting: "warning.main",
};

const statusLabels: Record<Exclude<ClaudeCodeStatus, null>, string> = {
  connected: "Connected",
  disconnected: "Disconnected",
  connecting: "Connecting",
};

/**
 * Single source of truth for the Claude Code connection status indicator.
 * Renders nothing when the status is unknown (null) — no fabricated states.
 */
export default function ConnectionStatus({
  status,
  label = "Claude Code",
  showLabel = true,
}: ConnectionStatusProps) {
  if (status === null) return null;

  return (
    <Tooltip title={`${label}: ${status}`}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Box
          sx={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: statusColors[status],
          }}
        />
        {showLabel && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: { xs: "none", sm: "inline" } }}
          >
            {label} {statusLabels[status]}
          </Typography>
        )}
      </Box>
    </Tooltip>
  );
}
