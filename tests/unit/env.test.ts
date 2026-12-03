import { validateEnv } from "@/lib/env";
import { describe, expect, it } from "vitest";

describe("validateEnv", () => {
  it("applies defaults for optional vars", () => {
    const env = validateEnv({});
    expect(env.NEXT_PUBLIC_APP_NAME).toBe("Rose");
    expect(env.NEXT_PUBLIC_APP_VERSION).toBe("0.1.0");
    expect(env.NODE_ENV).toBe("development");
  });

  it("accepts valid values", () => {
    const env = validateEnv({
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_NAME: "Rose",
      NEXT_PUBLIC_APP_VERSION: "1.2.3",
    });
    expect(env.NODE_ENV).toBe("production");
    expect(env.NEXT_PUBLIC_APP_VERSION).toBe("1.2.3");
  });

  it("rejects invalid NODE_ENV", () => {
    expect(() => validateEnv({ NODE_ENV: "staging" })).toThrow(/Environment validation failed/);
  });

  it("rejects empty app name", () => {
    expect(() => validateEnv({ NEXT_PUBLIC_APP_NAME: "" })).toThrow(
      /Environment validation failed/,
    );
  });
});
