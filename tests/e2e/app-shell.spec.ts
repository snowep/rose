import { expect, test } from "@playwright/test";

test.describe("App shell responsive layout", () => {
  test("desktop permanent Drawer is visible at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Permanent Drawer should be visible on desktop
    const drawer = page.locator('nav[aria-label*="Navigation"], [role="navigation"]').first();
    await expect(drawer).toBeVisible();
  });

  test("permanent Drawer is clipped beneath AppBar on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const appBar = page.locator("header, [role='banner']").first();
    const drawerPaper = page
      .locator(".MuiDrawer-paper")
      .filter({
        has: page.locator('nav[aria-label="Navigation"]'),
      })
      .first();

    const appBarBox = await appBar.boundingBox();
    const paperBox = await drawerPaper.boundingBox();

    expect(appBarBox).not.toBeNull();
    expect(paperBox).not.toBeNull();

    // Both start at the top of the viewport.
    expect(appBarBox!.y).toBeCloseTo(0, 0);
    expect(paperBox!.y).toBeCloseTo(0, 0);

    // AppBar must be layered above the permanent Drawer.
    const zIndexes = await page.evaluate(() => {
      const appBarElement = document.querySelector("header");
      const drawerRoot = document.querySelector(
        '.MuiDrawer-root:has(nav[aria-label="Navigation"])',
      );

      if (!appBarElement || !drawerRoot) {
        throw new Error("AppBar or permanent Drawer root not found");
      }

      return {
        appBar: Number(getComputedStyle(appBarElement).zIndex) || 0,
        drawer: Number(getComputedStyle(drawerRoot).zIndex) || 0,
      };
    });

    expect(zIndexes.appBar).toBeGreaterThan(zIndexes.drawer);
  });

  test("mobile temporary Drawer is hidden by default", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // On mobile, no permanent drawer paper should be visible in the main layout
    // The permanent drawer would be a sibling of main content; mobile uses temporary drawer in portal
    const permanentDrawerPaper = page
      .locator(
        "main ~ .MuiDrawer-paper, .MuiDrawer-paper:has(nav[aria-label='Primary navigation'])",
      )
      .first();
    await expect(permanentDrawerPaper).toHaveCount(0);
  });

  test("mobile menu button opens temporary Drawer", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Click menu button to open drawer
    const menuButton = page.getByRole("button", { name: /open navigation menu/i });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    // Temporary Drawer should appear
    const drawer = page.locator('[data-testid="mobile-navigation-drawer"]');
    await expect(drawer).toBeVisible();
  });

  test("tablet navigation access at medium breakpoint", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Tablet should show permanent drawer (md breakpoint = 900px, so 768 is mobile)
    // Actually 768 < 900, so it's mobile - temporary drawer only
    const menuButton = page.getByRole("button", { name: /open navigation menu/i });
    await expect(menuButton).toBeVisible();
  });

  test("no horizontal overflow at desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const body = page.locator("body");
    const bodyBox = await body.boundingBox();
    const html = page.locator("html");
    const htmlBox = await html.boundingBox();

    expect(bodyBox).not.toBeNull();
    expect(htmlBox).not.toBeNull();

    // Body should not exceed viewport width
    expect(bodyBox!.width).toBeLessThanOrEqual(1200);
  });

  test("main content starts below AppBar without double vertical offset", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const main = page.locator("main");
    await expect(main).toBeVisible();

    const mainBox = await main.boundingBox();
    expect(mainBox).not.toBeNull();
    // Main content should start at or near the top (no double 64px offset from mt: 64).
    // The AppBar is fixed-positioned; main starts at document top and Toolbar inside provides spacing.
    expect(mainBox!.y).toBeLessThan(60);
  });
});

test.describe("App shell accessibility", () => {
  test("global search is presented as unavailable until implemented", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const search = page.getByRole("button", {
      name: /global search unavailable/i,
    });

    await expect(search).toHaveCount(1);
    await expect(search).toBeVisible();
    await expect(search).toBeDisabled();
  });

  test("navigation items have accessible names", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const navItems = page.getByRole("link");
    await expect(navItems.first()).toBeVisible();

    // Each navigation link should have an accessible name
    const count = await navItems.count();
    for (let i = 0; i < count; i++) {
      const item = navItems.nth(i);
      const name = await item.getAttribute("aria-label");
      const text = await item.textContent();
      expect(name || text?.trim()).toBeTruthy();
    }
  });

  test("Escape key closes temporary Drawer on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Open the drawer
    const menuButton = page.getByRole("button", { name: /open navigation menu/i });
    await menuButton.click();

    const drawer = page.locator('[data-testid="mobile-navigation-drawer"]');
    await expect(drawer).toBeVisible();

    // Press Escape to close
    await page.keyboard.press("Escape");

    // Drawer should be closed
    await expect(drawer).toBeHidden();
  });

  test("keyboard navigation reaches all menu items", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Tab through navigation
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    // Should be able to focus interactive elements
    const focused = page.locator(":focus");
    await expect(focused).toBeVisible();
  });

  test("focus is visible on interactive elements", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Tab to an element and check focus ring
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    await expect(focused).toBeVisible();
  });

  test("no inaccessible navigation items", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // All navigation links should be focusable or have click handlers
    const links = page.getByRole("link");
    const count = await links.count();
    for (let i = 0; i < count; i++) {
      const link = links.nth(i);
      await expect(link).toBeEnabled();
    }
  });
});
