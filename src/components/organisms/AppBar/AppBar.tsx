"use client";

import Logo from "@/components/atoms/Logo";
import { PRIMARY_NAVIGATION_ID } from "@/config/navigation";
import { roseNoirBreakpoints } from "@/theme/theme";
import {
  Menu as MenuIcon,
  Notifications as NotificationsIcon,
  Person as PersonIcon,
  Search as SearchIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";
import type { SxProps, Theme } from "@mui/material";
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  AppBar as MuiAppBar,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";

export interface AppBarProps {
  onMenuClick: () => void;
  navigationOpen?: boolean;
  claudeCodeStatus?:
    | "connected"
    | "disconnected"
    | "connecting"
    | "Authenticated"
    | "Verified"
    | "Installed"
    | null;
  sessionStatus?: "active" | "idle" | "busy" | null;
  sx?: SxProps<Theme>;
}

function getSessionStatusColor(status: "active" | "idle" | "busy") {
  switch (status) {
    case "active":
      return "success.main";
    case "busy":
      return "warning.main";
    case "idle":
      return "error.main";
  }
}

function getClaudeStatusLabel(
  status: NonNullable<AppBarProps["claudeCodeStatus"]>,
) {
  switch (status) {
    case "connected":
    case "Authenticated":
    case "Verified":
      return "Connected";
    case "connecting":
      return "Connecting";
    case "disconnected":
      return "Disconnected";
    case "Installed":
      return "Installed";
    default:
      return status;
  }
}

export function AppBar({
  onMenuClick,
  navigationOpen = false,
  claudeCodeStatus = null,
  sessionStatus = null,
  sx,
}: AppBarProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationsAnchor, setNotificationsAnchor] =
    useState<null | HTMLElement>(null);

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleNotificationsMenuOpen = (
    event: React.MouseEvent<HTMLElement>,
  ) => {
    setNotificationsAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setNotificationsAnchor(null);
  };

  const getStatusColor = (
    status: NonNullable<AppBarProps["claudeCodeStatus"]>,
  ) => {
    if (
      status === "connected" ||
      status === "Authenticated" ||
      status === "Verified"
    ) {
      return "success.main";
    }
    if (status === "connecting" || status === "Installed") {
      return "warning.main";
    }
    if (status === "disconnected") return "error.main";
    return "text.disabled";
  };

  const statusLabels: Record<string, string> = {
    active: "Active Session",
    idle: "Idle",
    busy: "Busy",
  };

  return (
    <MuiAppBar position="fixed" elevation={0} sx={sx}>
      <Toolbar
        sx={{
          minHeight: "64px",
          px: { xs: 1, sm: 3 },
          justifyContent: "space-between",
          gap: 1,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 1, sm: 2 },
            flex: 1,
            minWidth: 0,
          }}
        >
          <IconButton
            edge={false}
            color="inherit"
            onClick={onMenuClick}
            aria-label={
              navigationOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={navigationOpen}
            aria-controls={PRIMARY_NAVIGATION_ID}
            sx={{
              ml: "0px !important",
              mr: 0,
              flexShrink: 0,
              display: "flex",
              [roseNoirBreakpoints.desktop]: { display: "none" },
            }}
          >
            <MenuIcon />
          </IconButton>
          <Link
            href="/"
            style={{
              textDecoration: "none",
              display: "flex",
              alignItems: "center",
            }}
          >
            <Logo />
          </Link>
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.25, sm: 1 },
            flexShrink: 0,
            minWidth: 0,
          }}
        >
          <Tooltip title="Global search is not available yet" describeChild>
            <span>
              <IconButton
                color="inherit"
                aria-label="Global Search unavailable"
                disabled
                sx={{ display: { xs: "none", sm: "inline-flex" } }}
              >
                <SearchIcon />
              </IconButton>
            </span>
          </Tooltip>
          {claudeCodeStatus !== null && (
            <Tooltip title={"Claude Code: " + claudeCodeStatus} describeChild>
              <Box
                role="status"
                aria-live="polite"
                aria-label={
                  "Claude Code " + getClaudeStatusLabel(claudeCodeStatus)
                }
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  whiteSpace: "nowrap",
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 8,
                    height: 8,
                    flex: "0 0 auto",
                    borderRadius: "50%",
                    backgroundColor: getStatusColor(claudeCodeStatus),
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: { xs: "none", sm: "inline" } }}
                >
                  Claude Code
                </Typography>
                <Typography
                  variant="caption"
                  color="text.primary"
                  sx={{ fontSize: { xs: "0.625rem", sm: "inherit" } }}
                >
                  {getClaudeStatusLabel(claudeCodeStatus)}
                </Typography>
              </Box>
            </Tooltip>
          )}
          {sessionStatus !== null && (
            <Tooltip title={statusLabels[sessionStatus] || sessionStatus}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: getSessionStatusColor(sessionStatus),
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: { xs: "none", sm: "inline" } }}
                >
                  {statusLabels[sessionStatus] || sessionStatus}
                </Typography>
              </Box>
            </Tooltip>
          )}
          <Tooltip title="Notifications">
            <IconButton
              onClick={handleNotificationsMenuOpen}
              color="inherit"
              aria-label="Notifications"
              sx={{ display: { xs: "none", sm: "inline-flex" } }}
            >
              <NotificationsIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Account">
            <IconButton
              onClick={handleProfileMenuOpen}
              color="inherit"
              aria-label="Account"
              size="medium"
            >
              <Avatar sx={{ width: 32, height: 32 }}>
                <PersonIcon fontSize="small" />
              </Avatar>
            </IconButton>
          </Tooltip>
        </Box>

        <Menu
          anchorEl={notificationsAnchor}
          open={Boolean(notificationsAnchor)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          <MenuItem disabled>
            <Typography variant="subtitle2">Notifications</Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled>
            <Typography variant="body2">No notifications</Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled>View all notifications</MenuItem>
        </Menu>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          <MenuItem disabled>
            <Typography variant="subtitle2">Owner Account</Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled>
            <PersonIcon fontSize="small" sx={{ mr: 2 }} /> Profile
          </MenuItem>
          <MenuItem disabled>
            <SettingsIcon fontSize="small" sx={{ mr: 2 }} /> Settings
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ color: "error.main" }}>
            Sign out
          </MenuItem>
        </Menu>
      </Toolbar>
    </MuiAppBar>
  );
}
