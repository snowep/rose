"use client";

import {
  PRIMARY_NAVIGATION_ID,
  getActiveNavigation,
  navigationSections,
} from "@/config/navigation";
import { Box, Divider, List, Typography } from "@mui/material";
import { usePathname } from "next/navigation";
import { NavigationItemComponent } from "./NavigationItem";

interface PrimaryNavigationProps {
  onItemClick?: () => void;
}

export function PrimaryNavigation({ onItemClick }: PrimaryNavigationProps) {
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);

  const isItemActive = (itemId: string) => active.itemId === itemId;

  return (
    <Box
      component="nav"
      id={PRIMARY_NAVIGATION_ID}
      aria-label="Navigation"
      sx={{ height: "100%", display: "flex", flexDirection: "column", overflowY: "auto" }}
    >
      {navigationSections.map((section) => (
        <Box key={section.id}>
          <Box
            sx={{
              px: 2,
              py: 1,
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                fontSize: "0.75rem",
                color: "text.secondary",
              }}
            >
              {section.label}
            </Typography>
          </Box>
          <List component="ul" disablePadding>
            {section.items.map((item) => (
              <NavigationItemComponent
                key={item.id}
                item={item}
                isActive={isItemActive(item.id)}
                compact={false}
                onClick={onItemClick}
              />
            ))}
          </List>
          {section.id !== navigationSections[navigationSections.length - 1]?.id && (
            <Divider component="li" variant="inset" sx={{ my: 1 }} />
          )}
        </Box>
      ))}
    </Box>
  );
}
