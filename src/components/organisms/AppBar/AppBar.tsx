"use client";

import Logo from "@/components/atoms/Logo";
import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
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
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";

export interface AppBarProps {
  onMenuClick: () => void;
  onNavToggle: () => void;
  onSearchClick?: () => void;
  collapsed: boolean;
  claudeCodeStatus?: "connected" | "disconnected" | "connecting" | null;
  sessionStatus?: "active" | "idle" | "busy" | null;
  sx?: SxProps;
}

export function AppBar({
  onMenuClick,
  onNavToggle,
  onSearchClick,
  collapsed,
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
            sx={{ mr: 1, display: { xs: "flex", sm: "none" } }}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>
          {!collapsed && (
            <IconButton
              color="inherit"
              onClick={onNavToggle}
              sx={{ mr: 1 }}
              aria-label="Collapse navigation"
            >
              <ChevronLeftIcon />
            </IconButton>
          )}
          {collapsed && (
            <IconButton
              color="inherit"
              onClick={onNavToggle}
              sx={{ mr: 1 }}
              aria-label="Expand navigation"
            >
              <ChevronRightIcon />
            </IconButton>
          )}
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center" }}>
            <Logo />
          </Link>
        </Box>

        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1, justifyContent: "center" }}
        >
          <Tooltip title="Global search (⌘K)">
            <IconButton onClick={onSearchClick} aria-label="Open global search">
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
                        : claudeCodeStatus === "connecting"
                          ? "warning.main"
                          : "error.main",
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
            <Box
              onClick={handleProfileMenuOpen}
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
            >
              <Avatar sx={{ width: 32, height: 32 }}>
                <PersonIcon fontSize="small" />
              </Avatar>
              <Typography variant="caption" sx={{ display: { xs: "none", sm: "inline" } }}>
                Owner
              </Typography>
            </Box>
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
            <Typography variant="subtitle2" gutterBottom>
              Notifications
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled>
            <Typography variant="body2">No notifications</Typography>
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleMenuClose}>View all notifications</MenuItem>
        </Menu>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          <MenuItem disabled>
            <Typography variant="subtitle2" gutterBottom>
              Owner Account
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleMenuClose}>
            <PersonIcon fontSize="small" sx={{ mr: 1 }} />
            Profile
          </MenuItem>
          <MenuItem onClick={handleMenuClose}>
            <SettingsIcon fontSize="small" sx={{ mr: 1 }} />
            Settings
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleMenuClose} sx={{ color: "error.main" }}>
            Sign out
          </MenuItem>
        </Menu>
      </Toolbar>
    </MuiAppBar>
  );
}
