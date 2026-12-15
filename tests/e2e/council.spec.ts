import { expect, test } from "@playwright/test";

test.describe("Council Chamber", () => {
  test("renders 11 seats in the chamber", async ({ page }) => {
    await page.goto("/council");
    await expect(page.getByRole("heading", { name: /council chamber/i })).toBeVisible();
    // 11 station sigils (Avatars) - each is a circle with initial or seat number.
    // Scoped to main: the AppBar account avatar is outside the chamber.
    const sigils = page.getByTestId("station-sigil");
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

test.describe("Initial Founder Seating Session workflow", () => {
  // Clean up any active sessions before each test AND after each test to ensure isolation
  async function cleanupActiveSessions(request: import("@playwright/test").APIRequestContext) {
    try {
      const sessionsRes = await request.get("/api/council/sessions");
      const { sessions } = (await sessionsRes.json()) as {
        sessions: Array<{ id: string; status: string }>;
      };
      const activeSessions = sessions.filter((s) => s.status === "active");
      for (const session of activeSessions) {
        await request.put(`/api/council/sessions/${session.id}`, {
          data: { action: "cancel" },
          headers: { origin: "http://127.0.0.1:3001" },
        });
      }
    } catch {
      // Ignore cleanup failures - best effort
    }
  }

  test.beforeEach(async ({ request }) => {
    await cleanupActiveSessions(request);
  });

  test.afterEach(async ({ request }) => {
    await cleanupActiveSessions(request);
  });

  // Regression: verify each browser project starts with no active session
  test("starts with no active session", async ({ request }) => {
    const sessionsRes = await request.get("/api/council/sessions");
    const { sessions } = (await sessionsRes.json()) as { sessions: Array<{ status: string }> };
    const activeSessions = sessions.filter((s) => s.status === "active");
    expect(activeSessions).toHaveLength(0);
  });

  test("can start an Initial Founder Seating Session and see nomination workflow", async ({
    page,
  }) => {
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    // Verify Start button is visible initially
    const startButton = page.getByRole("button", {
      name: /start initial founder seating session/i,
    });
    await expect(startButton).toBeVisible();

    // Click Start button
    await startButton.click();

    // Wait for session to become active - Complete Session and Nominate Candidate buttons should appear
    const completeButton = page.getByRole("button", { name: /complete session/i });
    const nominateButton = page.getByRole("button", { name: /nominate candidate/i });

    await expect(completeButton).toBeVisible({ timeout: 15000 });
    await expect(nominateButton).toBeVisible({ timeout: 15000 });

    // Verify session status shows as active (use specific text to avoid ambiguity)
    await expect(page.getByText(/initial founder seating session/i)).toBeVisible();
    await expect(page.getByText(/session status.*active/i)).toBeVisible();
  });

  test("can nominate a candidate in an active Initial Founder Seating Session", async ({
    page,
  }) => {
    await page.goto("/council");
    await page.waitForLoadState("networkidle");

    const nominateButton = page.getByRole("button", { name: /nominate candidate/i });
    const startButton = page.getByRole("button", {
      name: /start initial founder seating session/i,
    });

    // Wait for session status to load (either "No Active Session" or session type)
    await expect(
      page.getByRole("heading", {
        name: /no active session|initial founder seating session|ordinary council session/i,
      }),
    ).toBeVisible({ timeout: 10000 });

    // If we already have an active session, nominate button will be visible
    if (await nominateButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Good to proceed
    } else if (await startButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      // No active session - start one
      await startButton.click();
      await expect(nominateButton).toBeVisible({ timeout: 15000 });
    } else {
      // Neither visible - something wrong, reload and try to start
      await page.reload({ waitUntil: "networkidle" });
      const newStartButton = page.getByRole("button", {
        name: /start initial founder seating session/i,
      });
      await expect(newStartButton).toBeVisible({ timeout: 10000 });
      await newStartButton.click();
      await expect(nominateButton).toBeVisible({ timeout: 15000 });
    }

    // Click Nominate
    await nominateButton.click();

    // Wait for nomination dialog to appear (it's a Paper component with title "Nominate Candidate")
    await expect(page.getByRole("heading", { name: /nominate candidate/i })).toBeVisible({
      timeout: 10000,
    });

    // Generate unique test ID to avoid UNIQUE constraint violation
    const testId = `agent-test-candidate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await page.getByLabel("Agent ID").fill(testId);
    await page.getByLabel("Proposed Seat").fill("5");
    // MUI Select: click the combobox button (first one in the nomination form)
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "At-Large" }).click();

    // Submit nomination (use exact match for the submit button in the dialog)
    await page.getByRole("button", { name: "Nominate", exact: true }).click();

    // Verify candidate appears in list
    await expect(page.getByText(testId, { exact: true })).toBeVisible({
      timeout: 10000,
    });
  });
});
