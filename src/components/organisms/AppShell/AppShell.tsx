"use client";

import { Breadcrumbs } from "@/components/molecules/Breadcrumbs/Breadcrumbs";
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import { PrimaryNavigation } from "@/components/organisms/PrimaryNavigation/PrimaryNavigation";
import { ClaudeCodeStatusProvider, useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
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
const DESKTOP_QUERY = "(min-width: 1024px)";
const MOBILE_QUERY = "(max-width: 767px)";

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
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isMobile = useMediaQuery(MOBILE_QUERY);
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

  return (
    <Box sx={{ display: "flex", minWidth: 0, minHeight: "100dvh", width: "100%" }}>
      <AppBar
        onMenuClick={() => setMobileNavOpen(true)}
        claudeCodeStatus={claudeCodeStatus}
        sx={{ zIndex: theme.zIndex.drawer + 1 }}
      />

      {isDesktop ? (
        <Drawer
          variant="permanent"
          data-testid="desktop-navigation-drawer"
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
      ) : (
        <Drawer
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
          <PrimaryNavigation />
        </Drawer>
      )}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          minHeight: "100dvh",
          maxWidth: "100%",
          boxSizing: "border-box",
          py: 6,
          px: 4,
          "@media (min-width: 768px)": { px: 6, pb: 6 },
          "@media (min-width: 1024px)": {
            px: 8,
            ml: DRAWER_WIDTH + "px",
            width: "calc(100% - " + DRAWER_WIDTH + "px)",
            flexGrow: 0,
          },
          "@media (max-width: 767px)": {
            pb: "calc(64px + env(safe-area-inset-bottom) + 16px)",
          },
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
