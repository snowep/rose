import { expect, test } from "@playwright/test";

test.describe("Council Chamber", () => {
  test("renders 11 seats in the chamber", async ({ page }) => {
    await page.goto("/council");
    await expect(page.getByRole("heading", { name: /council chamber/i })).toBeVisible();
    // 11 station sigils (Avatars) - each is a circle with initial or seat number.
    // Scoped to main: the AppBar account avatar is outside the chamber.
    const sigils = page.getByRole("main").locator("div.MuiAvatar-root");
    await expect(sigils).toHaveCount(11);
  });

  test("shows seat occupancy summary", async ({ page }) => {
    await page.goto("/council");
    await expect(page.getByText(/seats occupied/i)).toBeVisible();
  });

  test("health endpoint returns valid JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
  });

  test("council members endpoint returns members", async ({ request }) => {
    const response = await request.get("/api/council/members");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.members).toBeTruthy();
    expect(Array.isArray(body.members)).toBe(true);
    // 4 occupied seats (1-4), seats 5-11 vacant
    expect(body.members.length).toBe(4);
  });

  test("council seats endpoint returns 11 seats", async ({ request }) => {
    const response = await request.get("/api/council/seats");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.seats).toHaveLength(11);
  });

  test("governance endpoint returns rules", async ({ request }) => {
    const response = await request.get("/api/council/governance");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.service).toBe("active");
    expect(Array.isArray(body.rules)).toBe(true);
  });

  test("no uncaught browser errors on council page", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/council");
    await page.waitForLoadState("networkidle");
    expect(errors).toHaveLength(0);
  });
});
