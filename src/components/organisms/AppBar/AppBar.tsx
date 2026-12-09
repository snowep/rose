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
import useMediaQuery from "@mui/material/useMediaQuery";
import Link from "next/link";
import { useState } from "react";

export interface AppBarProps {
  onMenuClick: () => void;
  claudeCodeStatus?: "connected" | "disconnected" | "connecting" | null;
  sessionStatus?: "active" | "idle" | "busy" | null;
  sx?: SxProps<Theme>;
}

export function AppBar({
  onMenuClick,
  claudeCodeStatus = null,
  sessionStatus = null,
  sx,
}: AppBarProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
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
            sx={{ mr: 1, display: isDesktop ? "none" : "flex" }}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>
          <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center" }}>
            <Logo />
          </Link>
        </Box>

        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1, justifyContent: "center" }}
        >
          <Tooltip title="Global search is not available yet">
            <IconButton disabled aria-label="Global search unavailable">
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
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setAnchorEl(event.currentTarget);
                }
              }}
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
            <Typography variant="subtitle2" gutterBottom>
              Owner Account
            </Typography>
          </MenuItem>
          <Divider />
          <MenuItem disabled>
            <PersonIcon fontSize="small" sx={{ mr: 1 }} />
            Profile
          </MenuItem>
          <MenuItem disabled>
            <SettingsIcon fontSize="small" sx={{ mr: 1 }} />
            Settings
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
