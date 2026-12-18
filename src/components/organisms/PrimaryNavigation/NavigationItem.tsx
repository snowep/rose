"use client";

import type { NavigationItem } from "@/config/navigation";
import { roseTokens } from "@/theme/theme";
import { ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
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
  const theme = useTheme();
  const content = (
    <>
      <ListItemIcon>
        <item.icon fontSize="medium" />
      </ListItemIcon>
      <ListItemText
        primary={
          <Typography variant="body2" sx={{ fontWeight: isActive ? 650 : 500 }}>
            {item.label}
          </Typography>
        }
      />
    </>
  );
  const sx = {
    textDecoration: "none",
    borderRadius: "8px",
    borderLeft: isActive ? "3px solid " + theme.palette.primary.main : "3px solid transparent",
    px: 4,
    py: compact ? 3 : 2,
    my: compact ? 1 : 0,
    mx: compact ? 2 : 1,
    color: isActive ? "text.primary" : "text.secondary",
    "& .MuiListItemIcon-root": {
      minWidth: 40,
      color: isActive ? "text.primary" : "text.secondary",
    },
    "&.Mui-selected": {
      color: "text.primary",
      backgroundColor: roseTokens.roseSelectedSurface,
    },
    "&.Mui-selected:hover": {
      backgroundColor: roseTokens.roseSelectedSurfaceHover,
    },
    "&.Mui-selected .MuiListItemIcon-root": {
      color: "text.primary",
    },
    "&:focus-visible": {
      outline: "2px solid " + theme.palette.primary.main,
      outlineOffset: 2,
      position: "relative",
      zIndex: 1,
    },
    "&:disabled": {
      opacity: 0.5,
      cursor: "not-allowed",
    },
  };

  return (
    <ListItem disablePadding>
      {item.href ? (
        <ListItemButton
          component={Link}
          href={item.href}
          disabled={item.disabled}
          selected={isActive}
          aria-current={isActive ? "page" : undefined}
          aria-label={item.tooltip || item.label}
          onClick={onClick}
          sx={sx}
        >
          {content}
        </ListItemButton>
      ) : (
        <ListItemButton disabled={item.disabled} onClick={onClick} sx={sx}>
          {content}
        </ListItemButton>
      )}
    </ListItem>
  );
}
