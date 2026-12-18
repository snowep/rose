"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { ClaudeCodeStatusProvider, useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import { roseNoirBreakpoints } from "@/theme/theme";
import { AccountBalance, Chat, Dashboard, Groups, MoreHoriz } from "@mui/icons-material";
import { BottomNavigation, BottomNavigationAction, Box, Drawer, Toolbar } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

interface AppShellProps {
  children: React.ReactNode;
}

const DRAWER_WIDTH = 280;
const PRIMARY_DRAWER_ID = "rose-primary-navigation-drawer";

const MOBILE_NAVIGATION = [
  { id: "dashboard", label: "Home", href: "/", icon: Dashboard },
  { id: "all-conversations", label: "Chats", href: "/conversations", icon: Chat },
  { id: "chamber", label: "Council", href: "/council", icon: AccountBalance },
  { id: "divisions", label: "Divisions", href: "/divisions", icon: Groups },
  { id: "more", label: "More", icon: MoreHoriz },
];

function AppShellContent({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const theme = useTheme();
  const isDesktop = useMediaQuery(roseNoirBreakpoints.desktop);
  const isMobile = useMediaQuery(roseNoirBreakpoints.mobile);
  const pathname = usePathname();
  const router = useRouter();
  const { status: claudeCodeStatus } = useClaudeCodeStatus();

  const activeNavigationId = pathname.startsWith("/conversations")
    ? "all-conversations"
    : pathname.startsWith("/council")
      ? "chamber"
      : pathname.startsWith("/divisions")
        ? "divisions"
        : pathname.startsWith("/diagnostics")
          ? "more"
          : "dashboard";

  const handleBottomNavigationChange = (_event: React.SyntheticEvent, value: string) => {
    if (value === "more") {
      setMobileNavOpen(true);
      return;
    }
    const destination = MOBILE_NAVIGATION.find((item) => item.id === value);
    if (destination?.href) router.push(destination.href);
  };

  const handleNavigationSelection = () => {
    if (!isDesktop) setMobileNavOpen(false);
  };

  return (
    <Box sx={{ display: "flex", minWidth: 0, minHeight: "100dvh", width: "100%" }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: "fixed",
          top: -64,
          left: 2,
          zIndex: theme.zIndex.tooltip,
          px: 3,
          py: 2,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1.5,
          color: "text.primary",
          backgroundColor: "background.paper",
          textDecoration: "none",
          "&:focus": { top: 8 },
          "&:focus-visible": {
            outline: "2px solid " + theme.palette.primary.main,
            outlineOffset: 2,
          },
        }}
      >
        Skip to main content
      </Box>

      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        navigationOpen={mobileNavOpen}
        claudeCodeStatus={claudeCodeStatus}
        sx={{
          zIndex: isDesktop ? theme.zIndex.drawer + 1 : theme.zIndex.appBar,
        }}
      />

      {isDesktop ? (
        <Drawer
          id={PRIMARY_DRAWER_ID}
          variant="permanent"
          data-testid="desktop-navigation-drawer"
          sx={{
            flexShrink: 0,
            width: DRAWER_WIDTH,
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
      ) : (
        <Drawer
          id={PRIMARY_DRAWER_ID}
          variant="temporary"
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
          ModalProps={{ keepMounted: true }}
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
          <Toolbar />
          <PrimaryNavigation onItemClick={handleNavigationSelection} />
        </Drawer>
      )}

      <Box
        component="main"
        id="main-content"
        tabIndex={-1}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          minHeight: "100dvh",
          maxWidth: "100%",
          boxSizing: "border-box",
          py: 6,
          px: 4,
          [roseNoirBreakpoints.tabletAndUp]: { px: 6, pb: 6 },
          [roseNoirBreakpoints.desktop]: {
            px: 8,
            flexGrow: 1,
          },
          [roseNoirBreakpoints.mobile]: {
            pb: "calc(64px + env(safe-area-inset-bottom) + 16px)",
          },
          "&:focus": { outline: "none" },
        }}
      >
        <Toolbar />
        <Breadcrumbs />
        <Box sx={{ minWidth: 0, overflowX: "clip" }}>{children}</Box>
      </Box>

      {isMobile && (
        <BottomNavigation
          component="nav"
          aria-label="Primary mobile navigation"
          data-testid="mobile-bottom-navigation"
          showLabels
          value={mobileNavOpen ? "more" : activeNavigationId}
          onChange={handleBottomNavigationChange}
          sx={{
            position: "fixed",
            zIndex: theme.zIndex.appBar,
            right: 0,
            bottom: 0,
            left: 0,
            width: "100%",
            height: "calc(64px + env(safe-area-inset-bottom))",
            pb: "env(safe-area-inset-bottom)",
          }}
        >
          {MOBILE_NAVIGATION.map((item) => (
            <BottomNavigationAction
              key={item.id}
              value={item.id}
              label={item.label}
              aria-label={item.label}
              icon={<item.icon fontSize="small" />}
            />
          ))}
        </BottomNavigation>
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
