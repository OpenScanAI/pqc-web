import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { clientKey } from "@/lib/client-key";

const req = (h: Record<string, string>) => new Request("https://x.test/api/scan", { headers: h });

describe("clientKey (rate-limit key)", () => {
  it("prefers CF-Connecting-IP", () => {
    expect(clientKey(req({ "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" }))).toBe("203.0.113.9");
  });
  it("regression: a spoofed first X-Forwarded-For entry does not change the key", () => {
    fc.assert(
      fc.property(fc.ipV4(), fc.ipV4(), (spoof, real) =>
        clientKey(req({ "x-forwarded-for": `${spoof}, ${real}` })) === real
      )
    );
  });
  it("falls back to a single key without headers", () => {
    expect(clientKey(req({}))).toBe("unknown");
  });
});
