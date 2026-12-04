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
  Badge,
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
import { styled } from "@mui/material/styles";
import Link from "next/link";
import { useState } from "react";

const StyledAppBar = styled(MuiAppBar)(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  borderBottom: `1px solid ${theme.palette.divider}`,
  zIndex: theme.zIndex.drawer + 1,
}));

const SearchButton = styled(IconButton)(({ theme }) => ({
  marginLeft: theme.spacing(1),
  backgroundColor: theme.palette.background.default,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  "&:hover": {
    backgroundColor: theme.palette.action.hover,
  },
}));

const StatusIndicator = styled(Box)<{ $status: "connected" | "disconnected" | "connecting" }>(
  ({ theme, $status }) => ({
    width: 8,
    height: 8,
    borderRadius: "50%",
    backgroundColor:
      $status === "connected"
        ? theme.palette.success.main
        : $status === "connecting"
          ? theme.palette.warning.main
          : theme.palette.error.main,
    boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
  }),
);

const UserMenuAnchor = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(0.5, 1),
  borderRadius: theme.shape.borderRadius,
  cursor: "pointer",
  "&:hover": {
    backgroundColor: theme.palette.action.hover,
  },
}));

export interface AppBarProps {
  onMenuClick: () => void;
  onNavToggle: () => void;
  onSearchClick?: () => void;
  collapsed: boolean;
  claudeCodeStatus?: "connected" | "disconnected" | "connecting";
  sessionStatus?: "active" | "idle" | "busy";
}

export function AppBar({
  onMenuClick,
  onNavToggle,
  onSearchClick,
  collapsed,
  claudeCodeStatus = "connected",
  sessionStatus = "active",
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
    <StyledAppBar position="fixed" elevation={0}>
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
            <SearchButton onClick={onSearchClick} aria-label="Open global search">
              <SearchIcon fontSize="medium" />
            </SearchButton>
          </Tooltip>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Tooltip title={`Claude Code: ${claudeCodeStatus}`}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <StatusIndicator $status={claudeCodeStatus} />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: { xs: "none", sm: "inline" } }}
              >
                Claude Code
              </Typography>
            </Box>
          </Tooltip>

          <Tooltip title={statusLabels[sessionStatus] || sessionStatus}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              <StatusIndicator
                $status={
                  sessionStatus === "active"
                    ? "connected"
                    : sessionStatus === "busy"
                      ? "connecting"
                      : "disconnected"
                }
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

          <Tooltip title="Notifications">
            <IconButton
              onClick={handleNotificationsMenuOpen}
              color="inherit"
              aria-label="Notifications"
            >
              <Badge badgeContent={3} color="error" max={9}>
                <NotificationsIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          <Tooltip title="Account">
            <UserMenuAnchor onClick={handleProfileMenuOpen}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: "primary.main" }}>
                <PersonIcon fontSize="small" />
              </Avatar>
              <Typography variant="caption" sx={{ display: { xs: "none", sm: "inline" } }}>
                Owner
              </Typography>
            </UserMenuAnchor>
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
          <MenuItem>
            <Typography variant="body2">New council session convened</Typography>
            <Typography variant="caption" color="text.secondary">
              2 minutes ago
            </Typography>
          </MenuItem>
          <MenuItem>
            <Typography variant="body2">Execution completed: Backend Engineer</Typography>
            <Typography variant="caption" color="text.secondary">
              15 minutes ago
            </Typography>
          </MenuItem>
          <MenuItem>
            <Typography variant="body2">Memory graph updated</Typography>
            <Typography variant="caption" color="text.secondary">
              1 hour ago
            </Typography>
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
    </StyledAppBar>
  );
}
