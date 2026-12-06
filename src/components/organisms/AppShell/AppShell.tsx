"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { MobileNavigation } from "@/components/organisms/MobileNavigation/MobileNavigation";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { SecondaryNavigation } from "@/components/organisms/SecondaryNavigation/SecondaryNavigation";
import { getActiveNavigation } from "@/config/navigation";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import Drawer from "@mui/material/Drawer";
import Toolbar from "@mui/material/Toolbar";
import useMediaQuery from "@mui/material/useMediaQuery";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;

export default function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);
  const isDesktop = useMediaQuery("(min-width: 900px)");

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
      }}
    >
      <CssBaseline />
      <AppBar onMenuClick={() => setMobileNavOpen(true)} onNavToggle={() => {}} collapsed={false} />
      {isDesktop ? (
        <Drawer
          variant="permanent"
          open
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: DRAWER_WIDTH,
              boxSizing: "border-box",
            },
          }}
        >
          <Toolbar />
          <PrimaryNavigation />
          <Box sx={{ display: { xs: "none", md: "block" }, height: "100%" }}>
            <SecondaryNavigation activeSectionId={active.sectionId} />
          </Box>
        </Drawer>
      ) : null}
      <Box
        sx={{
          flex: 1,
          pt: "64px",
          height: "calc(100vh - 64px)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          width: isDesktop ? `calc(100% - ${DRAWER_WIDTH}px)` : "100%",
          transition: "width 0.3s ease",
        }}
      >
        <Box component="main" sx={{ py: 4, flex: 1, minWidth: 0, overflowY: "auto" }}>
          <Toolbar />
          <Breadcrumbs />
          {children}
        </Box>
      </Box>
      {!isDesktop && (
        <MobileNavigation open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      )}
    </Box>
  );
}
