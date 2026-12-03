import Logo from "@/components/atoms/Logo";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
      }}
    >
      <Box component="header" sx={{ px: 3, py: 2, borderBottom: 1, borderColor: "divider" }}>
        <Logo />
      </Box>
      <Container component="main" sx={{ py: 4, flex: 1 }}>
        {children}
      </Container>
    </Box>
  );
}
