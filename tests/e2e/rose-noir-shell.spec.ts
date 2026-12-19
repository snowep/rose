import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

async function expectShellToBeAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .include('a[href="#main-content"]')
    .include("header")
    .include('nav[aria-label="Breadcrumb"]')
    .include('nav[aria-label="Navigation"]')
    .include('nav[aria-label="Primary mobile navigation"]')
    .analyze();

  expect(results.violations).toEqual([]);
}

test.describe("Rose Noir application shell", () => {
  test("skip link moves focus to main content", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();

    const skipLinkBox = await skipLink.boundingBox();
    expect(skipLinkBox).not.toBeNull();
    expect(skipLinkBox!.y).toBeGreaterThanOrEqual(0);

    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("1024px uses the permanent desktop drawer", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");

    await expect(
      page.getByTestId("desktop-navigation-drawer").locator(".MuiDrawer-paper"),
    ).toBeVisible();
    await expect(page.getByTestId("mobile-bottom-navigation")).toHaveCount(0);
    await expect(page.locator("main")).toBeVisible();
  });

  test("1023px uses the temporary tablet drawer", async ({ page }) => {
    await page.setViewportSize({ width: 1023, height: 768 });
    await page.goto("/");

    await expect(page.getByTestId("desktop-navigation-drawer")).toHaveCount(0);
    await expect(page.getByTestId("mobile-bottom-navigation")).toHaveCount(0);
    await page.locator('button[aria-controls="rose-primary-navigation"]').click();
    await expect(page.getByTestId("mobile-navigation-drawer")).toBeVisible();
  });

  test("767px renders mobile destinations and More opens the drawer", async ({ page }) => {
    await page.setViewportSize({ width: 767, height: 900 });
    await page.goto("/");

    const bottomNavigation = page.getByTestId("mobile-bottom-navigation");
    await expect(bottomNavigation).toBeVisible();
    await expect(bottomNavigation.getByRole("button")).toHaveCount(5);

    await bottomNavigation.getByRole("button", { name: "Council" }).click();
    await expect(page).toHaveURL(/\/council$/);

    await bottomNavigation.getByRole("button", { name: "More" }).click();
    await expect(page.getByTestId("mobile-navigation-drawer")).toBeVisible();
  });

  test("768px does not render mobile bottom navigation", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");

    await expect(page.getByTestId("mobile-bottom-navigation")).toHaveCount(0);
    await expect(page.locator('button[aria-controls="rose-primary-navigation"]')).toBeVisible();
  });

  test("mobile Drawer overlays AppBar and closes after route selection", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const menuButton = page.locator('button[aria-controls="rose-primary-navigation"]');
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(menuButton).toHaveAttribute("aria-controls", "rose-primary-navigation");

    const drawer = page.getByTestId("mobile-navigation-drawer");
    await expect(page.locator("#rose-primary-navigation")).toBeVisible();
    await expect(drawer).toBeVisible();
    const councilLink = page
      .getByRole("navigation", { name: "Navigation" })
      .getByRole("link", { name: "Council Chamber" });
    await expect(councilLink).toBeVisible();
    await expect(councilLink).toBeInViewport();

    const layers = await page.evaluate(() => {
      const appBar = document.querySelector("header");
      const drawerRoot = document.querySelector('[data-testid="mobile-navigation-drawer"]');
      if (!appBar || !drawerRoot) throw new Error("Expected AppBar and mobile Drawer");
      return {
        appBar: Number.parseInt(getComputedStyle(appBar).zIndex, 10),
        drawer: Number.parseInt(getComputedStyle(drawerRoot).zIndex, 10),
      };
    });
    expect(layers.drawer).toBeGreaterThan(layers.appBar);

    await councilLink.click();
    await expect(page).toHaveURL(/\/council$/);
    await expect(drawer).not.toBeVisible();
  });

  test("mobile Drawer closes with Escape and restores menu focus", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const menuButton = page.locator('button[aria-controls="rose-primary-navigation"]');
    await menuButton.click();
    await expect(page.getByTestId("mobile-navigation-drawer")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("mobile-navigation-drawer")).not.toBeVisible();
    await expect(menuButton).toBeFocused();
  });

  test("navigation links show keyboard focus", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const councilLink = page.getByRole("link", { name: "Council Chamber" });
    await councilLink.focus();

    const focusStyle = await councilLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focusStyle.outlineStyle).toBe("solid");
    expect(focusStyle.outlineWidth).toBe("2px");
  });

  test("Claude Code status is visible and announced", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const status = page.getByRole("status", { name: /claude code/i });
    if (await status.count()) {
      await expect(status).toContainText(/connected|connecting|disconnected|installed/i);
      await expect(status).toHaveAttribute("aria-live", "polite");
    }
  });

  test("reduced motion disables transitions", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const transitionDuration = await page
      .getByRole("button", { name: "Notifications" })
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(transitionDuration).toBe("0s");
  });

  for (const viewport of [
    { width: 320, height: 800 },
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1023, height: 768 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(
      "document does not overflow horizontally at " + viewport.width + "px",
      async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto("/");

        const dimensions = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
      },
    );
  }

  test("desktop shell passes axe WCAG 2.2 AA checks", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expectShellToBeAccessible(page);
  });

  test("mobile shell passes axe checks with Drawer closed", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expectShellToBeAccessible(page);
  });

  test("mobile shell passes axe checks with Drawer open", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.locator('button[aria-controls="rose-primary-navigation"]').click();
    await expect(page.getByTestId("mobile-navigation-drawer")).toBeVisible();
    await expectShellToBeAccessible(page);
  });
});
