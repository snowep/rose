"use client";

import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { MobileNavigation } from "@/components/organisms/MobileNavigation/MobileNavigation";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
      }}
    >
      <AppBar onMenuClick={() => setMobileNavOpen(true)} />
      <PrimaryNavigation open={true} collapsed={false} />
      <Container component="main" sx={{ py: 4, flex: 1, marginLeft: 72 }}>
        {children}
      </Container>
      <MobileNavigation open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    </Box>
  );
}
