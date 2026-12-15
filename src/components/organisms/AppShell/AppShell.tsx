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

  // Desktop permanent Drawer — MUI clipped-under-AppBar pattern.
  let desktopDrawer: React.ReactNode = null;
  if (isDesktop) {
    desktopDrawer = (
      <Drawer
        variant="permanent"
        sx={{
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            backgroundColor: "background.paper",
            borderRight: "1px solid",
            borderColor: "divider",
          },
        }}
      >
        <Toolbar />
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
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            backgroundColor: "background.paper",
            borderRight: "1px solid",
            borderColor: "divider",
          },
        }}
      >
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
        sx={{
          zIndex: theme.zIndex.drawer + 1,
        }}
      />

      {desktopDrawer}

      {mobileDrawer}

      <Box
        component="main"
        sx={{
          flexGrow: { xs: 1, md: 0 },
          minWidth: 0,
          py: 3,
          px: { xs: 0, md: 3 },
          maxWidth: "100%",
          // On desktop the permanent Drawer (280px) is taken out of the flex
          // flow (position: fixed alongside the fixed AppBar), so main must be
          // offset to its right and its width capped so it sits *beside* the
          // Drawer, not behind/under it.
          ml: { xs: 0, md: `${DRAWER_WIDTH}px` },
          width: { xs: "100%", md: `calc(100% - ${DRAWER_WIDTH}px)` },
          boxSizing: "border-box",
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
