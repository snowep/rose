"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { ClaudeCodeStatusProvider, useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import Toolbar from "@mui/material/Toolbar";
import { Theme, useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;
const APP_BAR_HEIGHT = 64;

function AppShellContent({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  // Desktop drawer — permanent, clipped under the AppBar.
  // The AppBar is position="fixed" at the viewport top, so the drawer paper
  // gets a top margin equal to the AppBar height so the paper itself begins
  // below the AppBar (MUI clipped drawer geometry).
  let desktopDrawer: React.ReactNode = null;
  if (isDesktop) {
    desktopDrawer = (
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            marginTop: APP_BAR_HEIGHT,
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
          width: DRAWER_WIDTH,
          flexShrink: 0,
          boxSizing: "border-box",
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
          },
        }}
      >
        <Toolbar />
        <PrimaryNavigation />
      </Drawer>
    );
  }

  return (
    <Box sx={{ display: "flex" }}>
      {/* CssBaseline is provided by ThemeRegistry at the app root */}

      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        claudeCodeStatus={claudeCodeStatus}
        sx={(theme: Theme) => ({
          zIndex: theme.zIndex.drawer + 1,
        })}
      />

      {desktopDrawer}

      {mobileDrawer}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          mt: APP_BAR_HEIGHT,
          ml: isDesktop ? DRAWER_WIDTH : 0,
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
