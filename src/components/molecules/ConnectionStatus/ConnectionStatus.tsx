"use client";

import { Box, Tooltip, Typography } from "@mui/material";

import type { ClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";

interface ConnectionStatusProps {
  status: ClaudeCodeStatus;
  label?: string;
}

const statusColors: Record<Exclude<ClaudeCodeStatus, null>, string> = {
  connected: "success.main",
  disconnected: "error.main",
  connecting: "warning.main",
  Authenticated: "warning.main",
  Verified: "success.main",
  Installed: "warning.main",
};

const statusLabels: Record<Exclude<ClaudeCodeStatus, null>, string> = {
  connected: "Connected",
  disconnected: "Disconnected",
  connecting: "Connecting",
  Authenticated: "Authenticated",
  Verified: "Verified",
  Installed: "Installed",
};

/**
 * Single source of truth for the Claude Code connection status indicator.
 * Renders nothing when the status is unknown (null) — no fabricated states.
 */
export default function ConnectionStatus({ status, label }: ConnectionStatusProps) {
  const Color = statusColors[status as keyof typeof statusColors];
  const Label = statusLabels[status as keyof typeof statusLabels];

  if (!status) return null;

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Tooltip title={Label}>
        <Typography color={Color} variant="body2">
          {label ? label : Label}
        </Typography>
      </Tooltip>
    </Box>
  );
}
