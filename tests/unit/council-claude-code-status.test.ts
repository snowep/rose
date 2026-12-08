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
      // This environment has the Claude Code CLI installed (`claude --version`
      // exits 0), so availability is true and a version string is reported.
      expect(body.installed).toBe(true);
      expect(typeof body.version).toBe("string");
      expect(body.version.length).toBeGreaterThan(0);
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
