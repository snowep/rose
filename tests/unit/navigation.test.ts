import {
  getActiveNavigation,
  getBreadcrumbs,
  getNavigationItemByHref,
  navigationSections,
} from "@/config/navigation";
import { describe, expect, it } from "vitest";

describe("navigation config", () => {
  it("every navigation item resolves to an implemented route", () => {
    const implementedRoutes = [
      "/",
      "/conversations",
      "/conversations/[id]",
      "/council",
      "/diagnostics",
      "/divisions",
      "/divisions/[id]",
    ];

    for (const section of navigationSections) {
      for (const item of section.items) {
        if (item.href) {
          // Static routes should match an implemented route
          if (!item.href.includes("[")) {
            expect(implementedRoutes).toContain(item.href);
          }
        }
      }
    }
  });

  it("no /conversations/new route exists", () => {
    for (const section of navigationSections) {
      for (const item of section.items) {
        expect(item.href).not.toBe("/conversations/new");
      }
    }
  });

  it("getActiveNavigation returns correct section for /", () => {
    const active = getActiveNavigation("/");
    expect(active.sectionId).toBe("command-center");
    expect(active.itemId).toBe("dashboard");
  });

  it("getActiveNavigation returns correct section for /conversations", () => {
    const active = getActiveNavigation("/conversations");
    expect(active.sectionId).toBe("conversations");
    expect(active.itemId).toBe("all-conversations");
  });

  it("getActiveNavigation matches conversation detail via /* pattern", () => {
    const active = getActiveNavigation("/conversations/abc-123");
    expect(active.sectionId).toBe("conversations");
    expect(active.itemId).toBe("all-conversations");
  });

  it("getActiveNavigation matches division detail via /* pattern", () => {
    const active = getActiveNavigation("/divisions/ops");
    expect(active.sectionId).toBe("organization");
    expect(active.itemId).toBe("divisions");
  });

  it("getActiveNavigation returns null for unknown routes", () => {
    const active = getActiveNavigation("/unknown");
    expect(active.sectionId).toBeNull();
    expect(active.itemId).toBeNull();
  });

  it("getNavigationItemByHref finds existing item", () => {
    const item = getNavigationItemByHref("/council");
    expect(item).toBeDefined();
    expect(item?.id).toBe("chamber");
  });

  it("getNavigationItemByHref returns null for non-existent route", () => {
    const item = getNavigationItemByHref("/conversations/new");
    expect(item).toBeUndefined();
  });

  describe("breadcrumbs", () => {
    it("returns Home breadcrumb for root", () => {
      const crumbs = getBreadcrumbs("/");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }]);
    });

    it("returns Home + item breadcrumb for /conversations (single-item section, no duplicate)", () => {
      const crumbs = getBreadcrumbs("/conversations");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }, { label: "All Conversations" }]);
    });

    it("returns Home + item breadcrumb for /council (single-item section, no duplicate)", () => {
      const crumbs = getBreadcrumbs("/council");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }, { label: "Council Chamber" }]);
    });

    it("returns Home + item breadcrumb for /divisions (single-item section, no duplicate)", () => {
      const crumbs = getBreadcrumbs("/divisions");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }, { label: "Divisions" }]);
    });

    it("returns Home + section + item for /diagnostics (multi-item section)", () => {
      const crumbs = getBreadcrumbs("/diagnostics");
      expect(crumbs).toEqual([
        { label: "Home", href: "/" },
        { label: "Command Center" },
        { label: "Diagnostics" },
      ]);
    });

    it("returns breadcrumbs for conversation detail", () => {
      const crumbs = getBreadcrumbs("/conversations/abc-123");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }, { label: "All Conversations" }]);
    });

    it("returns breadcrumbs for division detail", () => {
      const crumbs = getBreadcrumbs("/divisions/ops");
      expect(crumbs).toEqual([{ label: "Home", href: "/" }, { label: "Divisions" }]);
    });

    it("no two adjacent breadcrumbs have the same destination", () => {
      const paths = [
        "/",
        "/conversations",
        "/council",
        "/divisions",
        "/diagnostics",
        "/conversations/abc-123",
        "/divisions/ops",
      ];
      for (const pathname of paths) {
        const crumbs = getBreadcrumbs(pathname);
        for (let i = 1; i < crumbs.length; i++) {
          const prev = crumbs[i - 1]!;
          const curr = crumbs[i]!;
          expect(curr.label).not.toBe(prev.label);
          if (prev.href && curr.href) {
            expect(curr.href).not.toBe(prev.href);
          }
        }
      }
    });
  });
});
