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

export function NavigationItemComponent({ item, isActive, onClick, compact = false }: NavigationItemProps) {
  return (
    <ListItem disablePadding>
      <ListItemButton
        component={item.href ? Link : "div"}
        href={item.href}
        disabled={item.disabled}
        selected={isActive}
        aria-current={isActive ? "page" : undefined}
        aria-label={item.tooltip || item.label}
        onClick={onClick}
        sx={{
          textDecoration: "none",
          borderRadius: "8px",
          px: 4,
          py: compact ? 3 : 2,
          my: compact ? 1 : 0,
          mx: compact ? 2 : 1,
          color: isActive ? "text.primary" : "text.secondary",
          "& .MuiListItemIcon-root": { minWidth: 40, color: isActive ? "primary.main" : "text.secondary" },
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
          "&:disabled": { opacity: 0.5, cursor: "not-allowed" },
        }}
      >
        <ListItemIcon><item.icon fontSize="medium" /></ListItemIcon>
        <ListItemText primary={<Typography variant="body2" sx={{ fontWeight: isActive ? 650 : 500 }}>{item.label}</Typography>} />
      </ListItemButton>
    </ListItem>
  );
}
