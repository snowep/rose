"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { MobileNavigation } from "@/components/organisms/MobileNavigation/MobileNavigation";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { SecondaryNavigation } from "@/components/organisms/SecondaryNavigation/SecondaryNavigation";
import { getActiveNavigation } from "@/config/navigation";
import { useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import Box from "@mui/material/Box";
import CssBaseline from "@mui/material/CssBaseline";
import Drawer from "@mui/material/Drawer";
import { Theme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { usePathname } from "next/navigation";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;
const APP_BAR_HEIGHT = 64;

export default function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);
  const isDesktop = useMediaQuery("(min-width: 900px)");
  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  return (
    <Box
      sx={{
        height: "100dvh",
        overflow: "hidden",
        bgcolor: "background.default",
      }}
    >
      <CssBaseline />

      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        claudeCodeStatus={claudeCodeStatus}
        sx={(theme: Theme) => ({
          zIndex: theme.zIndex.drawer + 1,
        })}
      />

      <Box
        sx={{
          display: "flex",
          height: "100%",
          boxSizing: "border-box",
          pt: `${APP_BAR_HEIGHT}px`,
          minWidth: 0,
        }}
      >
        {isDesktop && (
          <Drawer
            variant="permanent"
            sx={{
              width: DRAWER_WIDTH,
              flexShrink: 0,
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                boxSizing: "border-box",
                top: `${APP_BAR_HEIGHT}px`,
                height: `calc(100dvh - ${APP_BAR_HEIGHT}px)`,
                overflowY: "auto",
              },
            }}
          >
            <PrimaryNavigation />
            <Box sx={{ flex: 1 }}>
              <SecondaryNavigation activeSectionId={active.sectionId} />
            </Box>
          </Drawer>
        )}

        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            height: `calc(100dvh - ${APP_BAR_HEIGHT}px)`,
            overflowY: "auto",
            px: { xs: 2, sm: 3, lg: 4 },
            py: 3,
          }}
        >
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
