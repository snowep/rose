"use client";

import { getActiveNavigation, navigationSections } from "@/config/navigation";
import { ChevronRight as ChevronRightIcon, Close as CloseIcon } from "@mui/icons-material";
import {
  Box,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const DRAWER_WIDTH = 320;
const APP_BAR_HEIGHT = 64;

interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNavigation({ open, onClose }: MobileNavigationProps) {
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(
    navigationSections.reduce(
      (acc, section) => {
        acc[section.id] = section.defaultExpanded ?? true;
        return acc;
      },
      {} as Record<string, boolean>,
    ),
  );

  const handleSectionToggle = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const isItemActive = (itemId: string) => {
    return active.itemId === itemId;
  };

  const lastSectionId = navigationSections[navigationSections.length - 1]?.id;

  const buttonSx = (activeItem: boolean) => ({
    borderRadius: 1,
    px: 2,
    py: 1.5,
    my: 0.5,
    mx: 1,
    color: activeItem ? "primary.main" : "text.primary",
    backgroundColor: activeItem ? "primary.light" : "transparent",
    "&:hover": {
      backgroundColor: activeItem ? "primary.light" : "action.hover",
    },
    "& .MuiListItemIcon-root": {
      minWidth: 40,
      color: activeItem ? "primary.main" : "text.secondary",
    },
    "&:focus-visible": {
      outline: "2px solid primary.main",
      outlineOffset: -2,
    },
  });

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        boxSizing: "border-box",
        "& .MuiDrawer-paper": {
          width: DRAWER_WIDTH,
          position: "fixed",
          top: APP_BAR_HEIGHT,
          left: 0,
          height: `calc(100vh - ${APP_BAR_HEIGHT}px)`,
          overflowY: "auto",
          backgroundColor: "background.paper",
          zIndex: (theme) => theme.zIndex.drawer,
        },
      }}
    >
      <Box
        component="nav"
        aria-label="Mobile navigation"
        data-testid="mobile-navigation-drawer"
        sx={{ height: "100%", display: "flex", flexDirection: "column" }}
      >
        <Box
          sx={{
            px: 2,
            py: 2,
            borderBottom: "1px solid",
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography
            variant="h6"
            sx={{
              fontWeight: 600,
              color: "text.primary",
            }}
          >
            Navigation
          </Typography>
          <IconButton onClick={onClose} aria-label="Close navigation">
            <CloseIcon />
          </IconButton>
        </Box>
        <Box component="ul" sx={{ flex: 1, overflowY: "auto" }}>
          {navigationSections.map((section) => (
            <Box key={section.id}>
              <Box
                sx={{
                  px: 2,
                  py: 2,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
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
                  <Box
                    onClick={() => handleSectionToggle(section.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleSectionToggle(section.id);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      p: 1,
                      color: "text.secondary",
                      borderRadius: 1,
                      cursor: "pointer",
                      "&:hover": {
                        backgroundColor: "action.hover",
                        color: "text.primary",
                      },
                      "&:focus-visible": {
                        outline: "2px solid primary.main",
                      },
                    }}
                  >
                    <ChevronRightIcon
                      sx={{
                        transform: expandedSections[section.id] ? "rotate(90deg)" : "rotate(0deg)",
                        transition: "transform 150ms ease",
                      }}
                    />
                  </Box>
                </Box>
              </Box>
              <Collapse in={expandedSections[section.id]} timeout="auto" unmountOnExit>
                <List component="ul" disablePadding>
                  {section.items.map((item) => {
                    const activeItem = isItemActive(item.id);

                    return (
                      <ListItem key={item.id} disablePadding sx={{ p: 0, m: 0 }}>
                        {item.href ? (
                          <Link
                            href={item.href}
                            style={{ textDecoration: "none", display: "block" }}
                          >
                            <ListItemButton
                              sx={buttonSx(activeItem)}
                              onClick={onClose}
                              disabled={item.disabled}
                              aria-current={activeItem ? "page" : undefined}
                              aria-label={item.tooltip || item.label}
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
                              {item.badge && (
                                <Box
                                  sx={{
                                    ml: "auto",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    minWidth: 16,
                                    height: 16,
                                    borderRadius: 1,
                                    bgcolor: "primary.main",
                                    color: "primary.contrastText",
                                    fontSize: "0.625rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {item.badge}
                                </Box>
                              )}
                            </ListItemButton>
                          </Link>
                        ) : (
                          <ListItemButton
                            sx={buttonSx(activeItem)}
                            disabled={item.disabled}
                            aria-current={activeItem ? "page" : undefined}
                            aria-label={item.tooltip || item.label}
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
              </Collapse>
              {section.id !== lastSectionId && (
                <Divider component="li" variant="inset" sx={{ my: 1 }} />
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Drawer>
  );
}
