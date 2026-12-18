"use client";

import { NavigationItemComponent } from "@/components/organisms/PrimaryNavigation/NavigationItem";
import { getActiveNavigation, navigationSections } from "@/config/navigation";
import { ChevronRight as ChevronRightIcon, Close as CloseIcon } from "@mui/icons-material";
import { Box, Collapse, Drawer, IconButton, List, ListItem, Typography } from "@mui/material";
import { usePathname } from "next/navigation";
import { useState } from "react";

const DRAWER_WIDTH = 280;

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

  const isItemActive = (itemId: string) => active.itemId === itemId;

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      sx={{
        "& .MuiDrawer-paper": {
          width: DRAWER_WIDTH,
          boxSizing: "border-box",
        },
      }}
    >
      <Box
        component="nav"
        aria-label="Mobile navigation"
        data-testid="mobile-navigation-drawer"
        sx={{ height: "100%", display: "flex", flexDirection: "column", overflowY: "auto" }}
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
          <Typography variant="h6" sx={{ fontWeight: 600, color: "text.primary" }}>
            Navigation
          </Typography>
          <IconButton onClick={onClose} aria-label="Close navigation">
            <CloseIcon />
          </IconButton>
        </Box>
        <Box component="ul" sx={{ flex: 1, overflowY: "auto", py: 1 }}>
          {navigationSections.map((section) => (
            <ListItem key={section.id} disablePadding>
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
                    id={`mobile-navigation-heading-${section.id}`}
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
                  <IconButton
                    size="small"
                    onClick={() => handleSectionToggle(section.id)}
                    aria-expanded={expandedSections[section.id]}
                    aria-controls={`mobile-navigation-section-${section.id}`}
                    aria-label={
                      expandedSections[section.id]
                        ? "Collapse " + section.label
                        : "Expand " + section.label
                    }
                  >
                    <ChevronRightIcon
                      sx={{
                        transform: expandedSections[section.id] ? "rotate(90deg)" : "rotate(0deg)",
                        transition: "transform 150ms ease",
                      }}
                    />
                  </IconButton>
                </Box>
              </Box>
              <Collapse
                id={`mobile-navigation-section-${section.id}`}
                in={expandedSections[section.id]}
                timeout="auto"
                unmountOnExit
                aria-labelledby={`mobile-navigation-heading-${section.id}`}
              >
                <List component="ul" disablePadding>
                  {section.items.map((item) => (
                    <NavigationItemComponent
                      key={item.id}
                      item={item}
                      isActive={isItemActive(item.id)}
                      onClick={onClose}
                      compact={true}
                    />
                  ))}
                </List>
              </Collapse>
            </ListItem>
          ))}
        </Box>
      </Box>
    </Drawer>
  );
}
