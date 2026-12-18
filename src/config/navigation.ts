"use client";

import { AccountBalance, BugReport, Chat, Dashboard, Groups, Memory } from "@mui/icons-material";
import type { SvgIconProps } from "@mui/material";

export const PRIMARY_NAVIGATION_ID = "rose-primary-navigation";

type IconComponent = React.ComponentType<
  SvgIconProps & { focusable?: boolean; "aria-hidden"?: boolean }
>;

export interface NavigationSection {
  id: string;
  label: string;
  icon?: IconComponent;
  items: NavigationItem[];
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export interface NavigationItem {
  id: string;
  label: string;
  icon: IconComponent;
  href?: string;
  children?: NavigationItem[];
  badge?: string | number;
  tooltip?: string;
  disabled?: boolean;
  requiredFeature?: string;
  matchPaths?: string[];
}

export const navigationSections: NavigationSection[] = [
  {
    id: "command-center",
    label: "Command Center",
    icon: Dashboard,
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: Dashboard,
        href: "/",
        matchPaths: ["/"],
      },
      {
        id: "diagnostics",
        label: "Diagnostics",
        icon: BugReport,
        href: "/diagnostics",
        matchPaths: ["/diagnostics"],
      },
    ],
  },
  {
    id: "conversations",
    label: "Conversations",
    icon: Chat,
    items: [
      {
        id: "all-conversations",
        label: "All Conversations",
        icon: Chat,
        href: "/conversations",
        matchPaths: ["/conversations", "/conversations/*"],
      },
    ],
  },
  {
    id: "council",
    label: "Council",
    icon: AccountBalance,
    items: [
      {
        id: "chamber",
        label: "Council Chamber",
        icon: AccountBalance,
        href: "/council",
        matchPaths: ["/council"],
      },
    ],
  },
  {
    id: "organization",
    label: "Organization",
    icon: Groups,
    items: [
      {
        id: "divisions",
        label: "Divisions",
        icon: Memory,
        href: "/divisions",
        matchPaths: ["/divisions", "/divisions/*"],
      },
    ],
  },
];

export function getNavigationItemByHref(href: string): NavigationItem | undefined {
  for (const section of navigationSections) {
    const found = findItemByHref(section.items, href);
    if (found) return found;
  }
  return undefined;
}

function findItemByHref(items: NavigationItem[], href: string): NavigationItem | undefined {
  for (const item of items) {
    if (item.href === href) return item;
    if (item.children) {
      const found = findItemByHref(item.children, href);
      if (found) return found;
    }
  }
  return undefined;
}

export interface ActiveNavigation {
  sectionId: string | null;
  itemId: string | null;
  parentItemId: string | null;
}

export function getActiveNavigation(pathname: string): ActiveNavigation {
  for (const section of navigationSections) {
    for (const item of section.items) {
      if (item.matchPaths?.some((pattern) => matchPath(pathname, pattern))) {
        return { sectionId: section.id, itemId: item.id, parentItemId: null };
      }
      if (item.children) {
        for (const child of item.children) {
          if (child.matchPaths?.some((pattern) => matchPath(pathname, pattern))) {
            return { sectionId: section.id, itemId: child.id, parentItemId: item.id };
          }
        }
      }
    }
  }
  return { sectionId: null, itemId: null, parentItemId: null };
}

function matchPath(pathname: string, pattern: string): boolean {
  if (pattern === pathname) return true;
  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -2);
    return pathname.startsWith(prefix + "/");
  }
  if (pattern.includes("*")) {
    const prefix = pattern.slice(0, -1);
    return pathname.startsWith(prefix);
  }
  return false;
}

export function getBreadcrumbs(pathname: string): { label: string; href?: string }[] {
  const breadcrumbs: { label: string; href?: string }[] = [{ label: "Home", href: "/" }];

  // The root page is already represented by Home.
  if (pathname === "/") {
    return breadcrumbs;
  }

  const active = getActiveNavigation(pathname);

  if (!active.sectionId || !active.itemId) {
    return breadcrumbs;
  }

  const section = navigationSections.find((item) => item.id === active.sectionId);

  if (!section) {
    return breadcrumbs;
  }

  const item = section.items.find((entry) => entry.id === active.itemId);

  if (!item) {
    return breadcrumbs;
  }

  // Include a section label only when it represents a meaningful
  // parent grouping rather than a duplicate destination.
  const hasMultipleTopLevelItems = section.items.length > 1;

  if (active.parentItemId) {
    const parent = section.items.find((entry) => entry.id === active.parentItemId);

    if (parent) {
      breadcrumbs.push({ label: section.label });
      breadcrumbs.push({
        label: parent.label,
        href: parent.href,
      });
    }
  } else if (hasMultipleTopLevelItems) {
    breadcrumbs.push({ label: section.label });
  }

  breadcrumbs.push({
    label: item.label,
  });

  return breadcrumbs;
}
