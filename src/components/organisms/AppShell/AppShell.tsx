"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { ClaudeCodeStatusProvider, useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import Toolbar from "@mui/material/Toolbar";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;

function AppShellContent({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  // Desktop drawer — permanent, starts flush at top under the AppBar.
  // The AppBar uses default MUI z-index (appBar: 1100) and the drawer
  // has a higher z-index so it appears on top of the AppBar.
  let desktopDrawer: React.ReactNode = null;
  if (isDesktop) {
    desktopDrawer = (
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          // Drawer paper starts below the fixed AppBar (64px = AppBar height)
          "& .MuiDrawer-paper": { mt: 8 },
          backgroundColor: "background.paper",
          borderRight: "1px solid",
          borderColor: "divider",
        }}
      >
        <PrimaryNavigation />
      </Drawer>
    );
  }

  // Mobile drawer — temporary, opens from the left
  let mobileDrawer: React.ReactNode = null;
  if (!isDesktop) {
    mobileDrawer = (
      <Drawer
        variant="temporary"
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        data-testid="mobile-navigation-drawer"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          boxSizing: "border-box",
          // Mobile drawer keeps its own Toolbar at top
          backgroundColor: "background.paper",
          borderRight: "1px solid",
          borderColor: "divider",
          // Also elevate mobile drawer z-index for consistency
          zIndex: theme.zIndex.drawer + 2,
        }}
      >
        <Toolbar />
        <PrimaryNavigation />
      </Drawer>
    );
  }

  return (
    <Box sx={{ display: "flex", minWidth: 0 }}>
      {/* CssBaseline is provided by ThemeRegistry at the app root */}

      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        claudeCodeStatus={claudeCodeStatus}
        // Use DEFAULT MUI z-index for AppBar (theme.zIndex.appBar = 1100)
        // so the drawer can be set higher and remain visible.
        // Removed custom zIndex: theme.zIndex.drawer + 1 that was
        // causing the drawer to be hidden behind the AppBar.
        sx={{}}
      />

      {desktopDrawer}

      {mobileDrawer}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          py: 3,
          mt: 64,
          px: { xs: 0, md: 3 },
          maxWidth: "100%",
        }}
      >
        <Toolbar />
        <Breadcrumbs />
        <Box sx={{ overflow: "auto" }}>{children}</Box>
      </Box>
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
