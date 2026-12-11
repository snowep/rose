"use client";

import Logo from "@/components/atoms/Logo";
import {
  Menu as MenuIcon,
  Notifications as NotificationsIcon,
  Person as PersonIcon,
  Search as SearchIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  AppBar as MuiAppBar,
  SxProps,
  Theme,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";

export interface AppBarProps {
  onMenuClick: () => void;
  claudeCodeStatus?:
    "connected" | "disconnected" | "connecting" | "Authenticated" | "Verified" | "Installed" | null;
  sessionStatus?: "active" | "idle" | "busy" | null;
  sx?: SxProps<Theme>;
}

export function AppBar({
  onMenuClick,
  claudeCodeStatus = null,
  sessionStatus = null,
  sx,
}: AppBarProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationsAnchor, setNotificationsAnchor] = useState<null | HTMLElement>(null);

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleNotificationsMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setNotificationsAnchor(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setNotificationsAnchor(null);
  };

  const statusLabels: Record<string, string> = {
    active: "Active Session",
    idle: "Idle",
    busy: "Busy",
  };

  return (
    <MuiAppBar position="fixed" elevation={0} sx={sx}>
      <Toolbar sx={{ px: { xs: 2, sm: 3 }, justifyContent: "space-between" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flex: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuClick}
            sx={{ mr: 1, display: { xs: "flex", md: "none" } }}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center" }}>
            <Logo />
          </Link>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Tooltip title="Global search is not available yet">
            <IconButton
              disabled
              aria-label="Global search unavailable"
              sx={{
                "&:disabled": {
                  opacity: 0.5,
                  cursor: "not-allowed",
                },
              }}
            >
              <SearchIcon fontSize="medium" />
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          {claudeCodeStatus !== null && (
            <Tooltip title={`Claude Code: ${claudeCodeStatus}`}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor:
                      claudeCodeStatus === "connected"
                        ? "success.main"
                        : claudeCodeStatus === "Authenticated"
                          ? "success.main"
                          : claudeCodeStatus === "Verified"
                            ? "success.main"
                            : claudeCodeStatus === "connecting"
                              ? "warning.main"
                              : claudeCodeStatus === "disconnected"
                                ? "error.main"
                                : claudeCodeStatus === "Installed"
                                  ? "warning.main"
                                  : "transparent",
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: { xs: "none", sm: "inline" } }}
                >
                  Claude Code
                </Typography>
              </Box>
            </Tooltip>
          )}
          {sessionStatus !== null && (
            <Tooltip title={statusLabels[sessionStatus] || sessionStatus}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor:
                      sessionStatus === "active"
                        ? "success.main"
                        : sessionStatus === "busy"
                          ? "warning.main"
                          : "error.main",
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
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            <Typography variant="subtitle2" gutterBottom>
              Notifications
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            <Typography variant="body2">No notifications</Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            View all notifications
          </MenuItem>
        </Menu>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            <Typography variant="subtitle2" gutterBottom>
              Owner Account
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            <PersonIcon fontSize="small" sx={{ mr: 1 }} />
            Profile
          </MenuItem>
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed" }}>
            <SettingsIcon fontSize="small" sx={{ mr: 1 }} />
            Settings
          </MenuItem>
          <Divider />
          <MenuItem disabled sx={{ opacity: 0.5, cursor: "not-allowed", color: "error.main" }}>
            Sign out
          </MenuItem>
        </Menu>
      </Toolbar>
    </MuiAppBar>
  );
}
