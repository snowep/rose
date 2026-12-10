"use client";

import ConnectionStatus from "@/components/molecules/ConnectionStatus/ConnectionStatus";
import { useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import { Refresh as RefreshIcon } from "@mui/icons-material";
import { Box, Button, Card, CardContent, Chip, Divider, Stack, Typography } from "@mui/material";

function displayTimestamp(value: string | null): string {
  if (!value) return "Never";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

export default function DiagnosticsPage() {
  const { status, version, error, lastChecked, lastSuccessfulCheck, isChecking, refetch } =
    useClaudeCodeStatus();

  const passed = status === "Authenticated" || status === "Verified";
  const pending = status === "connecting" || status === null;

  return (
    <Box sx={{ maxWidth: 800, mx: "auto", py: 2 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Diagnostics
      </Typography>
      <Typography variant="body1" color="text.secondary" gutterBottom>
        Claude Code connection diagnostics. Status is polled from GET
        /api/council/claude-code/status; no state is fabricated.
      </Typography>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <ConnectionStatus status={status} label="Claude Code" />
              <Chip
                label={version ? `CLI ${version}` : "CLI version n/a"}
                size="small"
                variant="outlined"
                sx={{ ml: "auto" }}
              />
            </Box>
            <Divider />
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">Diagnostic result</Typography>
              {!pending && (
                <Chip
                  label={passed ? "Pass" : "Fail"}
                  size="small"
                  color={passed ? "success" : "error"}
                  variant="outlined"
                />
              )}
              {pending && (
                <Typography variant="body2" color="text.secondary">
                  Pending
                </Typography>
              )}
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">CLI version</Typography>
              <Typography variant="body2" color="text.secondary">
                {version ?? "—"}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">Error explanation</Typography>
              <Typography variant="body2" color="text.secondary">
                {error ?? "—"}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">Last successful check</Typography>
              <Typography variant="body2" color="text.secondary">
                {displayTimestamp(lastSuccessfulCheck)}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">Last check</Typography>
              <Typography variant="body2" color="text.secondary">
                {displayTimestamp(lastChecked)}
              </Typography>
            </Box>
            <Button startIcon={<RefreshIcon />} onClick={() => refetch()} disabled={isChecking}>
              {isChecking ? "Checking…" : "Rerun diagnostic"}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
