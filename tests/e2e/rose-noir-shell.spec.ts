import { expect, test } from "@playwright/test";

test.describe("Rose Noir application shell", () => {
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
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByTestId("mobile-navigation-drawer")).toBeVisible();
  });

  test("767px renders five mobile destinations and More opens the drawer", async ({ page }) => {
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
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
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
});
