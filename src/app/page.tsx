import AppShell from "@/components/organisms/AppShell";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export default function HomePage() {
  return (
    <AppShell>
      <Box sx={{ maxWidth: 640, mx: "auto", textAlign: "center", py: 8 }}>
        <Typography variant="h2" component="h2" gutterBottom>
          Rose
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Personal AI command center and agent ecosystem. An 11-seat AI Council, six divisions, and
          persistent organizational memory — powered by Claude Code.
        </Typography>
      </Box>
    </AppShell>
  );
}
