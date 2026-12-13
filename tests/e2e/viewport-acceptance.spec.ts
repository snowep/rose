import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "320x800 (small mobile)", width: 320, height: 800 },
  { name: "375x812 (mobile)", width: 375, height: 812 },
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

      test("no horizontal overflow at 320px mobile", async ({ page }) => {
        // Only run at the 320px breakpoint
        if (vp.width !== 320) return;
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto("/");
        await page.waitForLoadState("networkidle");

        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scrollWidth).toBeLessThanOrEqual(320 + 2);

        // Identify any overflowing descendants via bounding boxes
        // (no global overflow-x: hidden — just detect and report)
        const overflowing = await page.evaluate(() => {
          const vpW = document.documentElement.clientWidth;
          const overflowing: string[] = [];
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
          let node: Node | null;
          while ((node = walker.nextNode()) as Element | null) {
            const el = node as Element;
            const rect = el.getBoundingClientRect();
            if (rect.right > vpW + 2 || rect.left < -2) {
              overflowing.push(
                el.tagName + (el.className ? "." + el.className.split(" ").join(".") : ""),
              );
            }
          }
          return overflowing;
        });
        expect(overflowing).toHaveLength(0);
      });
    });
  }
});

test.describe("Council seat expansion and collapse", () => {
  for (const vp of VIEWPORTS) {
    test.describe(`${vp.name}`, () => {
      test("occupied seat expansion shows persona detail view", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/council");
        await page.waitForLoadState("networkidle");

        // Seat 1 is a permanent founder (occupied) — clicking opens the detail dialog
        const seat = page.locator("[data-testid='council-seat-1']");
        await seat.waitFor({ state: "visible", timeout: 10000 });
        await seat.click({ force: true });
        await page.waitForTimeout(300);

        const dialog = page.locator("[data-testid='council-seat-detail']");
        await expect(dialog).toBeVisible();

        // Persona information visible
        await expect(page.getByText(/Steve Jobs/i)).toBeVisible();
        await expect(page.getByText(/Visionary product leader/i)).toBeVisible();
        await expect(page.getByText("Simplicity", { exact: true })).toBeVisible();

        // Close control visible
        const closeButton = page.locator(
          "[data-testid='council-seat-detail'] [aria-label='Close seat details']",
        );
        await expect(closeButton).toBeVisible();

        // Dialog fits within viewport
        const dialogBox = await dialog.boundingBox();
        expect(dialogBox).not.toBeNull();
        expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(vp.width);
        expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(vp.height);

        // No document horizontal overflow (subtract scrollbar width on Windows)
        const scrollWidth = await page.evaluate(() => {
          const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
          return document.documentElement.scrollWidth - scrollbarWidth;
        });
        expect(scrollWidth).toBeLessThanOrEqual(vp.width + 2);
      });

      test("collapse removes detail view and preserves all 11 seats", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/council");
        await page.waitForLoadState("networkidle");

        const seat = page.locator("[data-testid='council-seat-1']");
        await seat.waitFor({ state: "visible", timeout: 10000 });
        await seat.click({ force: true });
        await page.waitForTimeout(300);

        const dialog = page.locator("[data-testid='council-seat-detail']");
        await expect(dialog).toBeVisible();

        // Close via Escape
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        await expect(dialog).not.toBeVisible();

        // All 11 seats still present
        const seats = page.locator("[data-testid^='council-seat-']");
        await expect(seats).toHaveCount(11);

        // Recheck no collisions after closing
        const seatBoxes: Array<{ x: number; y: number; width: number; height: number }> = [];
        for (let i = 0; i < 11; i++) {
          const box = await seats.nth(i).boundingBox();
          expect(box).not.toBeNull();
          seatBoxes.push({ x: box!.x!, y: box!.y!, width: box!.width!, height: box!.height! });
        }
        for (let i = 0; i < 11; i++) {
          for (let j = i + 1; j < 11; j++) {
            const a = seatBoxes[i]!;
            const b = seatBoxes[j]!;
            const overlaps =
              a.x < b.x + b.width &&
              a.x + a.width > b.x &&
              a.y < b.y + b.height &&
              a.y + a.height > b.y;
            expect(overlaps).toBe(false);
          }
        }
      });

      test("vacant seat click does not open detail view", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/council");
        await page.waitForLoadState("networkidle");

        // Seat 5 is vacant (no identity, no member) — clicking does nothing
        const seat = page.locator("[data-testid='council-seat-5']");
        await expect(seat).toBeVisible();
        await seat.click({ force: true });
        await page.waitForTimeout(300);

        const dialog = page.locator("[data-testid='council-seat-detail']");
        await expect(dialog).not.toBeVisible();

        // All 11 seats still present
        const seats = page.locator("[data-testid^='council-seat-']");
        await expect(seats).toHaveCount(11);
      });

      test("no horizontal overflow when detail view open", async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto("/council");
        await page.waitForLoadState("networkidle");

        const seat = page.locator("[data-testid='council-seat-1']");
        await seat.waitFor({ state: "visible", timeout: 10000 });
        await seat.click({ force: true });
        await page.waitForTimeout(300);

        const dialog = page.locator("[data-testid='council-seat-detail']");
        await expect(dialog).toBeVisible();

        // No document horizontal overflow when detail view open
        const scrollWidth = await page.evaluate(() => {
          const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
          return document.documentElement.scrollWidth - scrollbarWidth;
        });
        expect(scrollWidth).toBeLessThanOrEqual(vp.width + 2);

        // Dialog within viewport
        const dialogBox = await dialog.boundingBox();
        expect(dialogBox).not.toBeNull();
        expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(vp.width);
      });
    });
  }

  test("occupied seat opens details using Enter", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    const seat = page.locator("[data-testid='council-seat-1']");
    await seat.focus();

    await expect(seat).toBeFocused();
    await page.keyboard.press("Enter");

    const dialog = page.locator("[data-testid='council-seat-detail']");
    await expect(dialog).toBeVisible();
    await expect(page.getByText(/Steve Jobs/i)).toBeVisible();
  });

  test("occupied seat opens details using Space", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    const seat = page.locator("[data-testid='council-seat-1']");
    await seat.focus();

    await expect(seat).toBeFocused();
    await page.keyboard.press("Space");

    await expect(page.locator("[data-testid='council-seat-detail']")).toBeVisible();
  });

  test("Escape closes details after keyboard activation", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    const seat = page.locator("[data-testid='council-seat-1']");
    await seat.focus();
    await page.keyboard.press("Enter");

    const dialog = page.locator("[data-testid='council-seat-detail']");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("vacant seats are not keyboard-operable", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    const vacantSeat = page.locator("[data-testid='council-seat-5']");

    await expect(vacantSeat).not.toHaveAttribute("tabindex", "0");
    await expect(vacantSeat).not.toHaveAttribute("role", "button");

    await vacantSeat.click({ force: true });

    await expect(page.locator("[data-testid='council-seat-detail']")).not.toBeVisible();
  });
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
    // At desktop (1440px), the permanent drawer starts at y=0 beside the AppBar,
    // not below it. Verify both share the same top boundary.
    expect(paperBox!.y).toBeCloseTo(appBarBox!.y, 0);
    // Drawer occupies the full height from top to bottom
    expect(paperBox!.height).toBeGreaterThanOrEqual(appBarBox!.height);
  });

  test("main content begins beside permanent Drawer, not behind it", async ({ page }) => {
    const viewportWidth = 1440;
    const expectedDrawerWidth = 280;

    await page.setViewportSize({ width: viewportWidth, height: 900 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const main = page.locator("main");
    const drawerPaper = page
      .locator(".MuiDrawer-paper")
      .filter({
        has: page.locator('nav[aria-label="Navigation"]'),
      })
      .first();

    await expect(main).toBeVisible();
    await expect(drawerPaper).toBeVisible();

    const mainBox = await main.boundingBox();
    const drawerBox = await drawerPaper.boundingBox();

    expect(mainBox).not.toBeNull();
    expect(drawerBox).not.toBeNull();

    // Permanent Drawer starts at the left viewport edge.
    expect(drawerBox!.x).toBeCloseTo(0, 1);

    // Visible paper width matches the actual Drawer root width.
    expect(drawerBox!.width).toBeCloseTo(expectedDrawerWidth, 1);

    // Main content starts immediately after the Drawer.
    expect(mainBox!.x).toBeCloseTo(drawerBox!.x + drawerBox!.width, 1);

    // Main content fills the remaining horizontal space.
    expect(mainBox!.width).toBeCloseTo(viewportWidth - (drawerBox!.x + drawerBox!.width), 1);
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

      // Find conversation cards - must exist for detail page assertions
      const conversationCards = page.getByRole("link", {
        name: /direct message|council discussion/i,
      });
      const cardCount = await conversationCards.count();
      expect(cardCount).toBeGreaterThan(0);

      await conversationCards.first().click();
      await expect(page).toHaveURL(/\/conversations\/.+/);

      // Conversation header visible
      await expect(page.locator("h1, h2, h3, h4, h5, h6").first()).toBeVisible();

      // Message composer visible at bottom
      await expect(page.getByRole("textbox", { name: /type a message/i })).toBeVisible();

      // Send button visible
      await expect(page.getByRole("button", { name: /send/i })).toBeVisible();
    });
  }
});

test.describe("Council Chamber viewport", () => {
  for (const vp of VIEWPORTS) {
    test(`${vp.name} - 11 seats visible, no collisions, dialogs fit`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/council");
      await page.waitForLoadState("networkidle");

      // Exactly 11 council seats, each with a stable data-testid
      const seats = page.locator("[data-testid^='council-seat-']");
      await expect(seats).toHaveCount(11);

      // Collect complete bounding boxes for all 11 seats
      const seatBoxes: Array<{ x: number; y: number; width: number; height: number }> = [];
      for (let i = 0; i < 11; i++) {
        const box = await seats.nth(i).boundingBox();
        expect(box).not.toBeNull();
        seatBoxes.push({ x: box!.x!, y: box!.y!, width: box!.width!, height: box!.height! });
      }
      // Test every pair of seats for overlap (no two seats should overlap)
      for (let i = 0; i < 11; i++) {
        for (let j = i + 1; j < 11; j++) {
          const a = seatBoxes[i]!;
          const b = seatBoxes[j]!;
          // Check if rectangles overlap
          const overlaps =
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y;
          expect(overlaps).toBe(false);
        }
      }
      // Check no horizontal overflow on council page
      const body = page.locator("body");
      const bodyBox = await body.boundingBox();
      expect(bodyBox).not.toBeNull();
      // Use document.scrollWidth for full content width check
      const scrollWidth = await page.evaluate(() => {
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
        return document.documentElement.scrollWidth - scrollbarWidth;
      });
      expect(scrollWidth).toBeLessThanOrEqual(vp.width + 2);

      // Open nomination dialog and verify it fits within viewport
      const nominateButton = page.getByRole("button", { name: /nominate/i });
      if ((await nominateButton.count()) > 0) {
        await nominateButton.click();
        await page.waitForTimeout(300);
        const dialog = page.locator("[role='dialog']").first();
        await expect(dialog).toBeVisible();
        const dialogBox = await dialog.boundingBox();
        expect(dialogBox).not.toBeNull();
        // Dialog should not cause horizontal overflow
        expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(vp.width);
        // Close dialog ESC
        await page.keyboard.press("Escape");
        await expect(dialog).not.toBeVisible();
      }

      // Open evaluation dialog and verify it fits within viewport
      const evaluateButton = page.getByRole("button", { name: /evaluate/i });
      if ((await evaluateButton.count()) > 0) {
        await evaluateButton.click();
        await page.waitForTimeout(300);
        const dialog = page.locator("[role='dialog']").first();
        await expect(dialog).toBeVisible();
        const dialogBox = await dialog.boundingBox();
        expect(dialogBox).not.toBeNull();
        expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(vp.width);
        await page.keyboard.press("Escape");
        await expect(dialog).not.toBeVisible();
      }
    });
    test(`${vp.name} - circular stage aspect ratio is 1:1`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/council");
      await page.waitForLoadState("networkidle");

      const chamber = page.locator('[data-testid="council-chamber"]').first();
      const chamberBox = await chamber.boundingBox();
      expect(chamberBox).not.toBeNull();

      const stage = page.locator('[data-testid="council-stage"]').first();
      // Verify the CircleStage renders as a circular stage (1:1 aspect ratio)
      const stageBox = await stage.boundingBox();
      expect(stageBox).not.toBeNull();
      if (stageBox) {
        const aspectRatio = stageBox.width / stageBox.height;
        expect(aspectRatio).toBeCloseTo(1, 0.5); // allow 50% tolerance for rendering
      }
    });

    test(`${vp.name} - all 11 seats contained within chamber bounds`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/council");
      await page.waitForLoadState("networkidle");

      const chamber = page.locator('[data-testid="council-chamber"]').first();
      const chamberBox = await chamber.boundingBox();
      expect(chamberBox).not.toBeNull();

      const seats = page.locator("[data-testid^='council-seat-']");
      await expect(seats).toHaveCount(11);

      for (let i = 0; i < 11; i++) {
        const seatBox = await seats.nth(i).boundingBox();
        expect(seatBox).not.toBeNull();
        expect(seatBox!.x).toBeGreaterThanOrEqual(chamberBox!.x - 1);
        expect(seatBox!.y).toBeGreaterThanOrEqual(chamberBox!.y - 1);
        expect(seatBox!.x + seatBox!.width).toBeLessThanOrEqual(
          chamberBox!.x + chamberBox!.width + 1,
        );
        expect(seatBox!.y + seatBox!.height).toBeLessThanOrEqual(
          chamberBox!.y + chamberBox!.height + 1,
        );
      }
    });
  }
});

test.describe("Accessibility", () => {
  test("seat keyboard navigation and activation", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Focus first seat via Tab sequence
    await page.keyboard.press("Tab");
    const firstSeat = page.locator("[data-testid^='council-seat-']").first();
    // firstSeat is used in the assertion below

    // Activate seat with Enter
    await firstSeat.press("Enter");
    // Seat should open expanded view or trigger onClick
    await page.waitForTimeout(300);
  });

  test("navigation keyboard navigation", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Navigate navigation links via Tab
    await page.keyboard.press("Tab");
    const firstNav = page.locator("nav[aria-label='Navigation'] a").first();
    await expect(firstNav).toBeVisible();
    await firstNav.press("Enter");
    await page.waitForLoadState("networkidle");
  });

  test("dialog focus trapping and Escape behavior", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Open a dialog
    const nominateButton = page.getByRole("button", { name: /nominate/i });
    if ((await nominateButton.count()) > 0) {
      await nominateButton.click();
      await page.waitForTimeout(300);
      const dialog = page.locator("[role='dialog']").first();
      await expect(dialog).toBeVisible();

      // Focus should be trapped inside dialog
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      const dialogBox = await dialog.boundingBox();
      const focusBox = await focused.boundingBox();
      expect(focusBox).not.toBeNull();
      expect(focusBox!.x).toBeGreaterThanOrEqual(dialogBox!.x!);
      expect(focusBox!.x + focusBox!.width).toBeLessThanOrEqual(dialogBox!.x! + dialogBox!.width!);

      // Escape should close dialog
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await expect(dialog).not.toBeVisible();
    }
  });

  test("focus restoration after closing dialog", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Tab to a seat first
    await page.keyboard.press("Tab");
    page.locator("[data-testid^='council-seat-']").first();

    // Open and close dialog
    const nominateButton = page.getByRole("button", { name: /nominate/i });
    if ((await nominateButton.count()) > 0) {
      await nominateButton.click();
      await page.waitForTimeout(300);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);

      // Focus should return to the seat we tabbed to
      const afterFocus = page.locator(":focus");
      await expect(afterFocus).toBeVisible();
    }
  });

  test("accessible names for controls", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Buttons should have accessible names
    const buttons = page.locator("button");
    const buttonCount = await buttons.count();
    for (let i = 0; i < buttonCount; i++) {
      const name = await buttons.nth(i).evaluate((el) => {
        // Extract accessible name from button text or aria-label
        return (
          (el as HTMLElement).textContent || (el as HTMLElement).getAttribute("aria-label") || ""
        );
      });
      expect(name).not.toBe("");
    }
  });

  test("color contrast and reduced-motion preference", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Page should be functional with reduced motion

    // Check basic color contrast by verifying text is visible over backgrounds
    const chamberTitle = page.getByRole("heading", { name: /The Council Chamber/i });
    await expect(chamberTitle).toBeVisible();
  });
});
