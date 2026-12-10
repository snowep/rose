"use client";

import type { NavigationItem } from "@/config/navigation";
import { ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import Link from "next/link";

interface NavigationItemProps {
  item: NavigationItem;
  isActive: boolean;
  onClick?: () => void;
  compact?: boolean;
}

export function NavigationItemComponent({
  item,
  isActive,
  onClick,
  compact = false,
}: NavigationItemProps) {
  return (
    <ListItem disablePadding>
      {item.href ? (
        <ListItemButton
          component={Link}
          href={item.href}
          disabled={item.disabled}
          aria-current={isActive ? "page" : undefined}
          aria-label={item.tooltip || item.label}
          onClick={onClick}
          sx={{
            textDecoration: "none",
            display: "block",
            borderRadius: 1,
            px: compact ? 2 : 2,
            py: compact ? 1.5 : 1.5,
            my: compact ? 0.5 : 0,
            mx: compact ? 1 : 0,
            color: isActive ? "primary.main" : "text.primary",
            backgroundColor: isActive ? "primary.light" : "transparent",
            "&:hover": {
              backgroundColor: isActive ? "primary.light" : "action.hover",
            },
            "& .MuiListItemIcon-root": {
              minWidth: 40,
              color: isActive ? "primary.main" : "text.secondary",
            },
            "&:focus-visible": {
              outline: "2px solid primary.main",
              outlineOffset: -2,
            },
            "&:disabled": {
              opacity: 0.5,
              cursor: "not-allowed",
            },
          }}
        >
          <ListItemIcon>
            <item.icon fontSize="medium" />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography variant={compact ? "body2" : "body2"} sx={{ fontWeight: 500 }}>
                {item.label}
              </Typography>
            }
          />
        </ListItemButton>
      ) : (
        <ListItemButton
          disabled={item.disabled}
          sx={{
            borderRadius: 1,
            px: compact ? 2 : 2,
            py: compact ? 1.5 : 1.5,
            my: compact ? 0.5 : 0,
            mx: compact ? 1 : 0,
            color: isActive ? "primary.main" : "text.primary",
            backgroundColor: isActive ? "primary.light" : "transparent",
            "&:hover": {
              backgroundColor: isActive ? "primary.light" : "action.hover",
            },
            "& .MuiListItemIcon-root": {
              minWidth: 40,
              color: isActive ? "primary.main" : "text.secondary",
            },
            "&:focus-visible": {
              outline: "2px solid primary.main",
              outlineOffset: -2,
            },
            "&:disabled": {
              opacity: 0.5,
              cursor: "not-allowed",
            },
          }}
        >
          <ListItemIcon>
            <item.icon fontSize="medium" />
          </ListItemIcon>
          <ListItemText
            primary={
              <Typography variant={compact ? "body2" : "body2"} sx={{ fontWeight: 500 }}>
                {item.label}
              </Typography>
            }
          />
        </ListItemButton>
      )}
    </ListItem>
  );
}
