"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { MobileNavigation } from "@/components/organisms/MobileNavigation/MobileNavigation";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { SecondaryNavigation } from "@/components/organisms/SecondaryNavigation/SecondaryNavigation";
import { getActiveNavigation } from "@/config/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [primaryCollapsed, setPrimaryCollapsed] = useState(false);
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
      }}
    >
      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        onNavToggle={() => setPrimaryCollapsed((c) => !c)}
        collapsed={primaryCollapsed}
      />
      {/* Drawers are static flex children (paper position: relative), so offsets are automatic */}
      <Box
        sx={{
          display: "flex",
          flex: 1,
          pt: "64px",
          height: "calc(100vh - 64px)",
          overflow: "hidden",
        }}
      >
        <Box sx={{ display: { xs: "none", md: "block" }, height: "100%" }}>
          <PrimaryNavigation collapsed={primaryCollapsed} />
        </Box>
        <Box sx={{ display: { xs: "none", lg: "block" }, height: "100%" }}>
          <SecondaryNavigation activeSectionId={active.sectionId} />
        </Box>
        <Container component="main" sx={{ py: 4, flex: 1, minWidth: 0, overflowY: "auto" }}>
          <Breadcrumbs />
          {children}
        </Container>
      </Box>
      <MobileNavigation open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    </Box>
  );
}
