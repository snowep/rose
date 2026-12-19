"use client";

import type { ClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import { Box, Tooltip, Typography } from "@mui/material";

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
 * Renders an accessible Claude Code status indicator.
 * Unknown status is omitted rather than represented as a fabricated state.
 */
export default function ConnectionStatus({
  status,
  label,
}: ConnectionStatusProps) {
  if (!status) return null;

  const statusLabel = statusLabels[status];
  const tooltipLabel = `Claude Code: ${status}`;

  return (
    <Tooltip title={tooltipLabel} describeChild>
      <Box
        role="status"
        aria-live="polite"
        aria-label={label ? `${label} ${statusLabel}` : statusLabel}
        title={tooltipLabel}
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
      >
        <Box
          aria-hidden="true"
          sx={{
            width: 8,
            height: 8,
            flex: "0 0 auto",
            borderRadius: "50%",
            backgroundColor: statusColors[status],
          }}
        />
        {label && (
          <Typography component="span" variant="body2">
            {label}
          </Typography>
        )}
        {label && (
          <Typography
            component="span"
            variant="body2"
            color="text.secondary"
          >
            {statusLabel}
          </Typography>
        )}
      </Box>
    </Tooltip>
  );
}
