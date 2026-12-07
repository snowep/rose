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
import { styled } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const DRAWER_WIDTH = 320;
const APP_BAR_HEIGHT = 64;

const StyledDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== "open" && prop !== "variant",
})(({ theme, variant }) => ({
  width: DRAWER_WIDTH,
  flexShrink: 0,
  boxSizing: "border-box",
  backgroundColor: theme.palette.background.paper,
  ...(variant === "temporary" && {
    position: "fixed",
    top: APP_BAR_HEIGHT,
    left: 0,
    height: `calc(100vh - ${APP_BAR_HEIGHT}px)`,
    overflowY: "auto",
    zIndex: theme.zIndex.drawer,
  }),
}));

const DrawerHeader = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2),
  borderBottom: `1px solid ${theme.palette.divider}`,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
}));

const DrawerTitle = styled(Typography)(({ theme }) => ({
  fontWeight: 600,
  fontSize: "1.125rem",
  color: theme.palette.text.primary,
}));

const SectionHeader = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2, 2, 1),
  borderBottom: `1px solid ${theme.palette.divider}`,
}));

const SectionTitle = styled(Typography)(({ theme }) => ({
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  fontSize: "0.75rem",
  color: theme.palette.text.secondary,
}));

const NavListItem = styled(ListItem)(({ theme }) => ({
  padding: 0,
  margin: theme.spacing(0, 1),
}));

const NavListItemButton = styled(ListItemButton)<{ $active?: boolean }>(({ theme, $active }) => ({
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(1.5, 1),
  margin: theme.spacing(0.5, 0),
  color: $active ? theme.palette.primary.main : theme.palette.text.primary,
  backgroundColor: $active ? `${theme.palette.primary.main}15` : "transparent",
  "&:hover": {
    backgroundColor: $active ? `${theme.palette.primary.main}25` : theme.palette.action.hover,
  },
  "& .MuiListItemIcon-root": {
    color: $active ? theme.palette.primary.main : theme.palette.text.secondary,
    minWidth: 40,
  },
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

const CollapseIcon = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: theme.spacing(1),
  color: theme.palette.text.secondary,
  cursor: "pointer",
  borderRadius: theme.shape.borderRadius,
  "&:hover": {
    backgroundColor: theme.palette.action.hover,
    color: theme.palette.text.primary,
  },
}));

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
      <Box component="nav" aria-label="Navigation" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <DrawerHeader>
          <DrawerTitle>Navigation</DrawerTitle>
          <IconButton onClick={onClose} aria-label="Close navigation">
            <CloseIcon />
          </IconButton>
        </DrawerHeader>
        <Box component="ul" sx={{ flex: 1, overflowY: "auto" }}>
          {navigationSections.map((section) => (
            <Box key={section.id}>
              <SectionHeader>
                <Box
                  sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
                >
                  <SectionTitle>{section.label}</SectionTitle>
                  <Box
                    onClick={() => handleSectionToggle(section.id)}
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
                        transform: expandedSections[section.id]
                          ? "rotate(90deg)"
                          : "rotate(0deg)",
                        transition: "transform 150ms ease",
                      }}
                    />
                  </Box>
                </Box>
              </SectionHeader>
              <Collapse in={expandedSections[section.id]} timeout="auto" unmountOnExit>
                <List component="ul" disablePadding>
                  {section.items.map((item) => {
                    const activeItem = isItemActive(item.id);

                    return (
                      <NavListItem key={item.id} disablePadding>
                        {item.href ? (
                          <Link
                            href={item.href}
                            style={{ textDecoration: "none", display: "block" }}
                          >
                            <NavListItemButton
                              $active={activeItem}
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
                                    borderRadius: 8,
                                    bgcolor: "primary.main",
                                    color: "primary.contrastText",
                                    fontSize: "0.625rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {item.badge}
                                </Box>
                              )}
                            </NavListItemButton>
                          </Link>
                        ) : (
                          <NavListItemButton $active={activeItem} disabled={item.disabled}>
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
                          </NavListItemButton>
                        )}
                      </NavListItem>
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
