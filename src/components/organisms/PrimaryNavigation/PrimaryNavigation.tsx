"use client";

import { getActiveNavigation, navigationSections } from "@/config/navigation";
import { ChevronRight as ChevronRightIcon } from "@mui/icons-material";
import {
  Box,
  Collapse,
  Divider,
  Drawer,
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

const DRAWER_WIDTH = 280;
const DRAWER_WIDTH_COLLAPSED = 72;
const APP_BAR_HEIGHT = 64;

const StyledDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== "open" && prop !== "variant",
})(({ theme, open, variant }) => ({
  width: open ? DRAWER_WIDTH : DRAWER_WIDTH_COLLAPSED,
  flexShrink: 0,
  boxSizing: "border-box",
  borderRight: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  ...(variant === "permanent" && {
    position: "fixed",
    top: APP_BAR_HEIGHT,
    left: 0,
    height: `calc(100vh - ${APP_BAR_HEIGHT}px)`,
    overflowY: "auto",
  }),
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

const NavListItemButton = styled(ListItemButton)<{ $active?: boolean; $collapsed?: boolean }>(
  ({ theme, $active, $collapsed }) => ({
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
    "& .MuiListItemText-root": {
      opacity: $collapsed ? 0 : 1,
      width: $collapsed ? 0 : "auto",
      transition: "opacity 150ms ease, width 150ms ease",
      overflow: "hidden",
    },
    "&:focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
  }),
);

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

interface PrimaryNavigationProps {
  open: boolean;
  onClose?: () => void;
  collapsed: boolean;
}

export function PrimaryNavigation({ open, onClose, collapsed }: PrimaryNavigationProps) {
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

  return (
    <StyledDrawer
      variant="permanent"
      open={open}
      sx={{
        width: collapsed ? DRAWER_WIDTH_COLLAPSED : DRAWER_WIDTH,
      }}
    >
      <Box component="nav" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {navigationSections.map((section) => (
          <Box key={section.id}>
            <SectionHeader>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <SectionTitle>{section.label}</SectionTitle>
                {!collapsed && section.collapsible !== false && (
                  <CollapseIcon onClick={() => handleSectionToggle(section.id)}>
                    <ChevronRightIcon
                      sx={{
                        transform: expandedSections[section.id] ? "rotate(90deg)" : "rotate(0deg)",
                        transition: "transform 150ms ease",
                      }}
                    />
                  </CollapseIcon>
                )}
              </Box>
            </SectionHeader>
            <Collapse in={expandedSections[section.id] || collapsed} timeout="auto" unmountOnExit>
              <List component="ul" disablePadding>
                {section.items.map((item) => {
                  const activeItem = isItemActive(item.id);

                  return (
                    <NavListItem key={item.id} disablePadding>
                      {item.href ? (
                        <Link href={item.href} style={{ textDecoration: "none", display: "block" }}>
                          <NavListItemButton
                            $active={activeItem}
                            $collapsed={collapsed}
                            onClick={onClose}
                            disabled={item.disabled}
                            aria-current={activeItem ? "page" : undefined}
                            aria-label={item.tooltip || item.label}
                          >
                            <ListItemIcon>
                              <item.icon fontSize="medium" />
                            </ListItemIcon>
                            {!collapsed && (
                              <ListItemText
                                primary={
                                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                    {item.label}
                                  </Typography>
                                }
                              />
                            )}
                            {item.badge && !collapsed && (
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
                        <NavListItemButton
                          $active={activeItem}
                          $collapsed={collapsed}
                          disabled={item.disabled}
                        >
                          <ListItemIcon>
                            <item.icon fontSize="medium" />
                          </ListItemIcon>
                          {!collapsed && (
                            <ListItemText
                              primary={
                                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                  {item.label}
                                </Typography>
                              }
                            />
                          )}
                        </NavListItemButton>
                      )}
                    </NavListItem>
                  );
                })}
              </List>
            </Collapse>
            {!collapsed &&
              navigationSections.length > 0 &&
              section.id !== navigationSections[navigationSections.length - 1]?.id && (
                <Divider component="li" variant="inset" sx={{ my: 1 }} />
              )}
          </Box>
        ))}
      </Box>
    </StyledDrawer>
  );
}
