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
  const { status, version, error, lastChecked, lastSuccessfulCheck, isChecking, verify } =
    useClaudeCodeStatus();

  const passed =
    status === "Authenticated" || status === "Verified"
      ? true
      : status === "Installed"
        ? "partial"
        : false;

  const pending = status === "connecting" || status === null;

  // Determine the diagnostic action label based on current state
  const actionLabel = isChecking
    ? "Checking…"
    : pending
      ? "Connect"
      : status === "Verified"
        ? "Re-verify"
        : "Rerun diagnostic";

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
                  label={passed === true ? "Pass" : passed === "partial" ? "Partial" : "Fail"}
                  size="small"
                  color={passed === true ? "success" : passed === "partial" ? "warning" : "error"}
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
            {/* Three-tier status display */}
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body2">Runtime state</Typography>
              <Box sx={{ display: "flex", gap: 1 }}>
                {status !== null && (
                  <Stack direction="row" spacing={1}>
                    {status.includes("Verified") && (
                      <Chip label="Verified" size="small" color="success" variant="outlined" />
                    )}
                    {status === "Authenticated" && (
                      <Chip label="Authenticated" size="small" color="primary" variant="outlined" />
                    )}
                    {status === "Installed" && (
                      <Chip label="Installed" size="small" color="warning" variant="outlined" />
                    )}
                  </Stack>
                )}
                {pending && (
                  <Typography variant="body2" color="text.secondary">
                    —
                  </Typography>
                )}
              </Box>
            </Box>
            {/* Verification trigger button */}
            <Button
              startIcon={<RefreshIcon />}
              onClick={() => verify()}
              disabled={isChecking}
              variant="contained"
              sx={{ mt: 2 }}
            >
              {isChecking ? "Checking…" : actionLabel}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
