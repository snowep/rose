import { assertLocalHost, assertSameOrigin, requirePrincipal } from "@/lib/auth";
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

  it("accepts ::1 IPv6 loopback with same hostname", () => {
    const req = makeRequest("http://[::1]:3000/api/test", {
      origin: "http://[::1]:3000",
      host: "[::1]:3000",
    });
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it("rejects different port", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://localhost:3001",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin port does not match request port");
  });

  it("rejects different scheme", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "https://localhost:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin protocol does not match request protocol");
  });

  it("rejects different hostname (non-loopback)", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://example.com:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin host is not allowed");
  });

  it("rejects 127.0.0.1 Origin with localhost request (exact hostname required)", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://127.0.0.1:3000",
      host: "localhost:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin host does not match request host");
  });

  it("rejects localhost Origin with 127.0.0.1 request (exact hostname required)", () => {
    const req = makeRequest("http://127.0.0.1:3000/api/test", {
      origin: "http://localhost:3000",
      host: "127.0.0.1:3000",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin host does not match request host");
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

  it("rejects when Host port does not match Origin port", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      origin: "http://localhost:3000",
      host: "localhost:9999",
    });
    expect(() => assertSameOrigin(req)).toThrow("Origin port does not match request port");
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

describe("assertLocalHost", () => {
  it("accepts localhost Host", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      host: "localhost:3000",
    });
    expect(() => assertLocalHost(req)).not.toThrow();
  });

  it("accepts 127.0.0.1 Host", () => {
    const req = makeRequest("http://127.0.0.1:3000/api/test", {
      host: "127.0.0.1:3000",
    });
    expect(() => assertLocalHost(req)).not.toThrow();
  });

  it("rejects non-loopback Host", () => {
    const req = makeRequest("http://example.com:3000/api/test", {
      host: "example.com:3000",
    });
    expect(() => assertLocalHost(req)).toThrow("Request host is not allowed");
  });

  it("rejects Host port mismatch", () => {
    const req = makeRequest("http://localhost:3000/api/test", {
      host: "localhost:9999",
    });
    expect(() => assertLocalHost(req)).toThrow("Host port does not match request URL port");
  });

  it("rejects missing Host", () => {
    const reqNoHost = new NextRequest("http://localhost:3000/api/test", {
      headers: {},
    });
    expect(() => assertLocalHost(reqNoHost)).toThrow("Missing host header");
  });
});
