import { expect, test } from "@playwright/test";

test.describe("Rose application shell", () => {
  test("application opens and renders product identity", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("header").getByText("Rose")).toBeVisible();
    await expect(page.getByText("Personal AI command center and agent ecosystem")).toBeVisible();
  });

  test("health endpoint returns valid JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      name: "Rose",
      status: "ok",
      version: expect.any(String),
      environment: expect.any(String),
      timestamp: expect.any(String),
    });
  });

  test("no uncaught browser errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(errors).toHaveLength(0);
  });
});
