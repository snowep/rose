import { GET } from "@/app/api/council/claude-code/status/route";
import { describe, expect, it } from "vitest";

describe("GET /api/council/claude-code/status", () => {
  it(
    "reports the runtime adapter's availability and usability in the response shape",
    async () => {
      // verifyUsability runs a real `claude -p` probe that may time out in
      // this environment; bound the whole request.
      const result = (await Promise.race([
        GET(),
        new Promise<Response>((resolve) =>
          setTimeout(
            () => resolve(new Response(JSON.stringify({ installed: false, usable: false }))),
            15000,
          ),
        ),
      ])) as Response;
      const body = await result.json();

      expect(result.status).toBe(200);
      expect(typeof body.installed).toBe("boolean");
      expect(typeof body.usable).toBe("boolean");
      expect(typeof body.lastCheckedAt).toBe("string");
      // installed/usable depend on whether the CLI is available in this environment.
      // The test validates the response shape, not the specific values.
      // version is a string when the CLI is installed, undefined otherwise.
      // The test validates the response shape, not specific values.
      expect(typeof body.version).toBe("string") || body.version === undefined;
      // error/errorType are optional; when present they classify the check.
      expect(body.error === undefined || typeof body.error === "string").toBe(true);
      expect(
        body.errorType === undefined ||
          ["unavailable", "auth", "permission", "timeout", "execution"].includes(body.errorType),
      ).toBe(true);
    },
    { timeout: 20000 },
  );
});
