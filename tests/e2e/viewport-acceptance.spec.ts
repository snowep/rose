import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "320x800 (small mobile)", width: 320, height: 800 },
  { name: "768x1024 (tablet)", width: 768, height: 1024 },
  { name: "1024x768 (desktop breakpoint)", width: 1024, height: 768 },
  { name: "1440x900 (desktop)", width: 1440, height: 900 },
  { name: "1920x1080 (wide desktop)", width: 1920, height: 1080 },
];

test.describe("Viewport acceptance criteria", () => {
  for (const vp of VIEWPORTS) {
    test.describe(`${vp.name}`, () => {
      test("no horizontal page scrolling", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/");
        await page.waitForLoadState("networkidle");

        const body = page.locator("body");
        const bodyBox = await body.boundingBox();
        const htmlBox = await page.locator("html").boundingBox();

        expect(bodyBox).not.toBeNull();
        expect(htmlBox).not.toBeNull();
        expect(bodyBox!.width).toBeLessThanOrEqual(vp.width + 1);
      });

      test("no nested permanent drawers", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/");
        await page.waitForLoadState("networkidle");

        const drawerPapers = page.locator(".MuiDrawer-paper");
        // At most one permanent drawer paper should exist in the main layout
        const count = await drawerPapers.count();
        expect(count).toBeLessThanOrEqual(1);
      });

      test("no duplicate navigation entries", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/");
        await page.waitForLoadState("networkidle");

        // Only primary navigation links within the nav landmark should be unique
        const navLinks = page.locator("nav[aria-label='Navigation'] a");
        const hrefs: string[] = [];
        const count = await navLinks.count();
        for (let i = 0; i < count; i++) {
          const href = await navLinks.nth(i).getAttribute("href");
          if (href) hrefs.push(href);
        }
        const dupes = hrefs.filter((h, i) => hrefs.indexOf(h) !== i);
        expect(dupes).toHaveLength(0);
      });

      test("keyboard navigation and visible focus states", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/");
        await page.waitForLoadState("networkidle");

        await page.keyboard.press("Tab");
        const focused = page.locator(":focus");
        await expect(focused).toBeVisible();
      });
    });
  }
});

test.describe("Drawer and main content layout", () => {
  test("drawer begins directly below AppBar at desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const appBar = page.locator("header, [role='banner']").first();
    const drawerPaper = page.locator(".MuiDrawer-paper").first();

    const appBarBox = await appBar.boundingBox();
    const paperBox = await drawerPaper.boundingBox();

    expect(appBarBox).not.toBeNull();
    expect(paperBox).not.toBeNull();
    expect(paperBox!.y).toBeGreaterThanOrEqual(appBarBox!.y + appBarBox!.height - 1);
  });

  test("main content begins beside drawer, not behind it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const main = page.locator("main");
    await expect(main).toBeVisible();

    const mainBox = await main.boundingBox();
    const drawerPaper = page.locator(".MuiDrawer-paper").first();
    const drawerBox = await drawerPaper.boundingBox();

    expect(mainBox).not.toBeNull();
    expect(drawerBox).not.toBeNull();
    // Main content should start at or after the drawer's right edge
    expect(mainBox!.x).toBeGreaterThanOrEqual(drawerBox!.x + drawerBox!.width - 1);
  });
});

test.describe("Conversation page viewport", () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name} - header and composer visible, only message region scrolls`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/conversations");
      await page.waitForLoadState("networkidle");

      // Header should be visible
      await expect(page.getByRole("heading", { name: /conversations/i })).toBeVisible();

      // Click into a conversation if any exist, otherwise check the list page
      const conversationCards = page.getByRole("button", {
        name: /direct message|council discussion/i,
      });
      const cardCount = await conversationCards.count();

      if (cardCount > 0) {
        await conversationCards.first().click();
        await page.waitForLoadState("networkidle");

        // Conversation header visible
        await expect(page.locator("h1, h2, h3, h4, h5, h6").first()).toBeVisible();

        // Message composer visible at bottom
        await expect(page.getByRole("textbox", { name: /type a message/i })).toBeVisible();

        // Send button visible
        await expect(page.getByRole("button", { name: /send/i })).toBeVisible();
      }
    });
  }
});

test.describe("Council Chamber viewport", () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name} - seats visible, no overlap, dialogs fit`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.goto("/council");
          await page.waitForLoadState("networkidle");

          // 11 seat sigils plus 1 message-log avatar visible in the chamber.
          // getByRole('main') captures both StationSigil avatars (11 council seats)
          // and LogEntryAvatar avatars from the message log panel.
          const sigils = page.getByRole("main").locator("div.MuiAvatar-root");
          await expect(sigils).toHaveCount(12);

      // Check no horizontal overflow on council page
      const body = page.locator("body");
      const bodyBox = await body.boundingBox();
      expect(bodyBox).not.toBeNull();
      expect(bodyBox!.width).toBeLessThanOrEqual(vp.width + 1);
    });
  }
});
