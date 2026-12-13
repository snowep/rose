import { assertSameOrigin, requirePrincipal } from "@/lib/auth";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

function makeRequest(url: string, headers: Record<string, string> = {}): NextRequest {
  const req = new NextRequest(url, { headers });
  return req;
}

describe("assertSameOrigin", () => {
  it("accepts same hostname, scheme and port", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://localhost:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it("rejects different port", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://localhost:3001",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin does not match request origin");
  });

  it("rejects different scheme", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "https://localhost:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin does not match request origin");
  });

  it("rejects different hostname", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://127.0.0.1:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin does not match request origin");
  });

  it("rejects malformed Origin", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "not-a-valid-url",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Invalid origin header");
  });

  it("rejects missing Origin for mutations", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Missing origin header");
  });

  it("rejects missing Host", () => {
    // headers.delete isn't available on NextRequest headers; construct without host
    const reqNoHost = new NextRequest("http://localhost:3000/api/test", {
      headers: { origin: "http://localhost:3000" },
    });
    expect(() => assertSameOrigin(reqNoHost)).toThrow("Missing host header");
  });

  it("rejects non-loopback host", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://example.com:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin host is not allowed");
  });

  it("rejects when Host does not match request URL", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://localhost:3000",
      host: "localhost:9999",
    });
    expect(() => assertSameOrigin(req)).toThrow("Host does not match request URL");
  });
});

describe("requirePrincipal — GET does not require origin", () => {
  it("GET request without Origin header does not throw", async () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      host: "localhost:3000",
    });
    const principal = await requirePrincipal(req);
    expect(principal).toEqual({ id: "owner-principal", type: "owner" });
  });

  it("POST request without Origin header throws", async () => {
    const req = new NextRequest("http://localhost:3000/api/test", {
      method: "POST",
      headers: { host: "localhost:3000" },
    });
    await expect(requirePrincipal(req)).rejects.toThrow("Missing origin header");
  });
});
