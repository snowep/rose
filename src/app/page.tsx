import AppShell from "@/components/organisms/AppShell";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Link from "next/link";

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
        <Box sx={{ mt: 4 }}>
          <Button component={Link} href="/conversations" variant="contained" sx={{ mr: 2 }}>
            View Conversations
          </Button>
          <Button component={Link} href="/council" variant="outlined">
            Council Chamber
          </Button>
        </Box>
      </Box>
    </AppShell>
  );
}
