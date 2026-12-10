"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { MobileNavigation } from "@/components/organisms/MobileNavigation/MobileNavigation";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { ClaudeCodeStatusProvider, useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import Drawer from "@mui/material/Drawer";
import Toolbar from "@mui/material/Toolbar";
import { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;

function AppShellContent({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width: 960px)");
  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  return (
    <Box sx={{ display: "flex" }}>
      <CssBaseline />

      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        claudeCodeStatus={claudeCodeStatus}
        sx={(theme: Theme) => ({
          zIndex: theme.zIndex.drawer + 1,
        })}
      />

      <Drawer
        variant="permanent"
        open={isDesktop}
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
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
        <Toolbar />
        <Breadcrumbs />
        <Box sx={{ overflow: "auto" }}>{children}</Box>
      </Box>

      {!isDesktop && (
        <MobileNavigation open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      )}
    </Box>
  );
}

export default function AppShell({ children }: AppShellProps) {
  return (
    <ClaudeCodeStatusProvider>
      <AppShellContent>{children}</AppShellContent>
    </ClaudeCodeStatusProvider>
  );
}
