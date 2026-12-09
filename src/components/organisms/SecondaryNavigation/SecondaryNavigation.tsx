"use client";

import { getActiveNavigation, navigationSections } from "@/config/navigation";
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface SecondaryNavigationProps {
  activeSectionId: string | null;
}

export function SecondaryNavigation({ activeSectionId }: SecondaryNavigationProps) {
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);

  const section = navigationSections.find((s) => s.id === activeSectionId);

  if (!section) return null;

  const isItemActive = (itemId: string) => {
    return active.itemId === itemId;
  };

  return (
    <Drawer variant="permanent" open>
      <Box component="nav" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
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
          {section.items.map((item) => {
            const activeItem = isItemActive(item.id);

            return (
              <ListItem key={item.id} disablePadding>
                {item.href ? (
                  <ListItemButton
                    component={Link}
                    href={item.href}
                    disabled={item.disabled}
                    aria-current={activeItem ? "page" : undefined}
                    aria-label={item.tooltip || item.label}
                    sx={{
                      textDecoration: "none",
                      display: "block",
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
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {item.label}
                        </Typography>
                      }
                    />
                  </ListItemButton>
                ) : (
                  <ListItemButton
                    disabled={item.disabled}
                    sx={{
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
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {item.label}
                        </Typography>
                      }
                    />
                  </ListItemButton>
                )}
              </ListItem>
            );
          })}
        </List>
      </Box>
    </Drawer>
  );
}
