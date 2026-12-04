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
import { styled } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";

const DRAWER_WIDTH = 280;
const APP_BAR_HEIGHT = 64;

const StyledDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== "open" && prop !== "variant",
})(({ theme, variant }) => ({
  width: DRAWER_WIDTH,
  flexShrink: 0,
  boxSizing: "border-box",
  borderRight: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  ...(variant === "permanent" && {
    position: "fixed",
    top: APP_BAR_HEIGHT,
    left: 72,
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

interface SecondaryNavigationProps {
  activeSectionId: string | null;
  open: boolean;
  onClose?: () => void;
}

export function SecondaryNavigation({ activeSectionId, open, onClose }: SecondaryNavigationProps) {
  const pathname = usePathname();
  const active = getActiveNavigation(pathname);

  const section = navigationSections.find((s) => s.id === activeSectionId);

  if (!section) return null;

  const isItemActive = (itemId: string) => {
    return active.itemId === itemId;
  };

  return (
    <StyledDrawer variant="permanent" open={open}>
      <Box component="nav" sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <SectionHeader>
          <SectionTitle>{section.label}</SectionTitle>
        </SectionHeader>
        <List component="ul" disablePadding>
          {section.items.map((item) => {
            const activeItem = isItemActive(item.id);

            return (
              <NavListItem key={item.id} disablePadding>
                {item.href ? (
                  <Link href={item.href} style={{ textDecoration: "none", display: "block" }}>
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
      </Box>
    </StyledDrawer>
  );
}
