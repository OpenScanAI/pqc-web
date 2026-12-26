import { describe, it, expect } from "vitest";
import { parseTarget, isAllowedPort, PROTOCOLS } from "@/lib/scan";

describe("parseTarget protocols", () => {
  it("defaults to https on port 443", () => {
    const r = parseTarget("example.com");
    expect(r.protocol.scheme).toBe("https");
    expect(r.port).toBe(443);
    expect(r.host).toBe("example.com");
  });

  it("parses https scheme with explicit port", () => {
    const r = parseTarget("https://example.com:8443");
    expect(r.protocol.scheme).toBe("https");
    expect(r.port).toBe(8443);
  });

  it("parses smtp scheme and default port", () => {
    const r = parseTarget("smtp://example.com");
    expect(r.protocol.scheme).toBe("smtp");
    expect(r.port).toBe(587);
  });

  it("parses imap scheme and default port", () => {
    const r = parseTarget("imap://example.com");
    expect(r.protocol.scheme).toBe("imap");
    expect(r.port).toBe(143);
  });

  it("parses smtps scheme and default port", () => {
    const r = parseTarget("smtps://example.com");
    expect(r.protocol.scheme).toBe("smtps");
    expect(r.port).toBe(465);
  });
});

describe("isAllowedPort", () => {
  it("allows https on 443 and 8443", () => {
    expect(isAllowedPort(PROTOCOLS.https, 443)).toBe(true);
    expect(isAllowedPort(PROTOCOLS.https, 8443)).toBe(true);
    expect(isAllowedPort(PROTOCOLS.https, 80)).toBe(false);
  });

  it("allows smtp on 25, 587 and 2525", () => {
    expect(isAllowedPort(PROTOCOLS.smtp, 587)).toBe(true);
    expect(isAllowedPort(PROTOCOLS.smtp, 25)).toBe(true);
    expect(isAllowedPort(PROTOCOLS.smtp, 465)).toBe(false);
  });
});
