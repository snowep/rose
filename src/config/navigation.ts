"use client";

import {
  AccountBalance,
  Analytics,
  Assignment,
  Chat,
  Dashboard,
  Folder,
  Groups,
  History,
  Search,
  Settings,
} from "@mui/icons-material";
import type { SvgIconProps } from "@mui/material";

// MUI v6 icons are React components that accept SvgIconProps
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
        id: "global-search",
        label: "Global Search",
        icon: Search,
        href: "/search",
        tooltip: "Open command palette (⌘K)",
        matchPaths: ["/search"],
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
        matchPaths: ["/conversations"],
      },
      {
        id: "council-discussions",
        label: "Council Discussions",
        icon: AccountBalance,
        href: "/conversations?type=council-wide",
        matchPaths: ["/conversations"],
      },
      {
        id: "direct-conversations",
        label: "Direct Messages",
        icon: Chat,
        href: "/conversations?type=direct",
        matchPaths: ["/conversations"],
      },
      {
        id: "new-conversation",
        label: "New Conversation",
        icon: Chat,
        href: "/conversations/new",
        matchPaths: ["/conversations/new"],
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
      {
        id: "members",
        label: "Council Members",
        icon: Groups,
        href: "/council/members",
        matchPaths: ["/council/members"],
      },
      {
        id: "sessions",
        label: "Meetings & Sessions",
        icon: History,
        href: "/council/sessions",
        matchPaths: ["/council/sessions"],
      },
      {
        id: "proposals",
        label: "Proposals & Voting",
        icon: Assignment,
        href: "/council/proposals",
        matchPaths: ["/council/proposals"],
      },
      {
        id: "governance",
        label: "Governance",
        icon: Settings,
        href: "/council/governance",
        matchPaths: ["/council/governance"],
      },
      {
        id: "history",
        label: "Council History",
        icon: History,
        href: "/council/history",
        matchPaths: ["/council/history"],
      },
    ],
  },
  {
    id: "organization",
    label: "Organization",
    icon: Groups,
    items: [
      {
        id: "overview",
        label: "Organization Overview",
        icon: Groups,
        href: "/organization",
        matchPaths: ["/organization"],
      },
      {
        id: "divisions",
        label: "Divisions",
        icon: Folder,
        href: "/divisions",
        matchPaths: ["/divisions"],
      },
      {
        id: "staff-directory",
        label: "Staff Directory",
        icon: Groups,
        href: "/organization/staff",
        matchPaths: ["/organization/staff"],
      },
      {
        id: "agent-registry",
        label: "Agent Registry",
        icon: Analytics,
        href: "/organization/agents",
        matchPaths: ["/organization/agents"],
      },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    icon: Assignment,
    items: [
      {
        id: "tasks",
        label: "Tasks",
        icon: Assignment,
        href: "/operations/tasks",
        matchPaths: ["/operations/tasks"],
      },
      {
        id: "delegation",
        label: "Delegation & Assignments",
        icon: Assignment,
        href: "/operations/delegation",
        matchPaths: ["/operations/delegation"],
      },
      {
        id: "execution-history",
        label: "Execution History",
        icon: History,
        href: "/operations/executions",
        matchPaths: ["/operations/executions"],
      },
      {
        id: "approvals",
        label: "Approvals & Attention Queue",
        icon: Search,
        href: "/operations/approvals",
        matchPaths: ["/operations/approvals"],
      },
    ],
  },
  {
    id: "institutional-memory",
    label: "Institutional Memory",
    icon: History,
    items: [
      {
        id: "memory-library",
        label: "Memory Library",
        icon: Folder,
        href: "/memory",
        matchPaths: ["/memory"],
      },
      {
        id: "memory-search",
        label: "Memory Search",
        icon: Search,
        href: "/memory/search",
        matchPaths: ["/memory/search"],
      },
      {
        id: "memory-graph",
        label: "Memory Graph",
        icon: Analytics,
        href: "/memory/graph",
        matchPaths: ["/memory/graph"],
      },
    ],
  },
  {
    id: "intelligence",
    label: "Intelligence & Insights",
    icon: Analytics,
    items: [
      {
        id: "analytics",
        label: "Analytics",
        icon: Analytics,
        href: "/analytics",
        matchPaths: ["/analytics"],
      },
      {
        id: "activity-history",
        label: "Activity & Operational History",
        icon: History,
        href: "/analytics/activity",
        matchPaths: ["/analytics/activity"],
      },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    icon: Folder,
    items: [
      {
        id: "files",
        label: "Files & Documents",
        icon: Folder,
        href: "/resources/files",
        matchPaths: ["/resources/files"],
      },
      {
        id: "integrations",
        label: "Integrations",
        icon: Settings,
        href: "/resources/integrations",
        matchPaths: ["/resources/integrations"],
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    icon: Settings,
    items: [
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
        href: "/settings",
        matchPaths: ["/settings"],
      },
      {
        id: "runtime-config",
        label: "Runtime Configuration",
        icon: Settings,
        href: "/settings/runtime",
        matchPaths: ["/settings/runtime"],
      },
      {
        id: "permissions",
        label: "Permissions",
        icon: Groups,
        href: "/settings/permissions",
        matchPaths: ["/settings/permissions"],
      },
      {
        id: "database",
        label: "Database",
        icon: Folder,
        href: "/settings/database",
        matchPaths: ["/settings/database"],
      },
      {
        id: "logs",
        label: "Logs",
        icon: History,
        href: "/settings/logs",
        matchPaths: ["/settings/logs"],
      },
      {
        id: "backup",
        label: "Backup",
        icon: Folder,
        href: "/settings/backup",
        matchPaths: ["/settings/backup"],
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
  if (pattern.endsWith("*")) {
    const prefix = pattern.slice(0, -1);
    return pathname.startsWith(prefix);
  }
  return false;
}

export function getBreadcrumbs(pathname: string): { label: string; href?: string }[] {
  const breadcrumbs: { label: string; href?: string }[] = [{ label: "Home", href: "/" }];

  const active = getActiveNavigation(pathname);
  if (!active.sectionId || !active.itemId) return breadcrumbs;

  const section = navigationSections.find((s) => s.id === active.sectionId);
  if (!section) return breadcrumbs;

  breadcrumbs.push({ label: section.label, href: section.items[0]?.href });

  const item = section.items.find((i) => i.id === active.itemId);
  if (item) {
    if (active.parentItemId) {
      const parent = section.items.find((i) => i.id === active.parentItemId);
      if (parent) {
        breadcrumbs.push({ label: parent.label, href: parent.href });
      }
    }
    breadcrumbs.push({ label: item.label, href: item.href });
  }

  return breadcrumbs;
}
