import { describe, it, expect } from "vitest";
import { lookupRemediation, FINDING_CODES } from "@/lib/remediation";

describe("lookupRemediation", () => {
  it("returns a generic snippet for unknown finding codes", () => {
    const r = lookupRemediation("DOES_NOT_EXIST", "unknown");
    expect(r.code).toBe("DOES_NOT_EXIST");
    expect(r.snippet).toContain("No specific remediation");
  });

  it("returns a generic snippet for every defined finding code", () => {
    for (const code of FINDING_CODES) {
      const r = lookupRemediation(code, "unknown");
      expect(r.snippet.length).toBeGreaterThan(0);
      expect(r.title.length).toBeGreaterThan(0);
    }
  });

  it("picks a Cloudflare-specific snippet when the edge is Cloudflare", () => {
    const r = lookupRemediation("NO_HYBRID_KEX", "Cloudflare");
    expect(r.snippet).toContain("Cloudflare dashboard");
  });

  it("picks an nginx snippet when the server banner contains nginx", () => {
    const r = lookupRemediation("NO_HYBRID_KEX", "nginx/1.24.0");
    expect(r.snippet).toContain("ssl_ecdh_curve");
  });

  it("prefers the CDN dashboard snippet over a server banner match", () => {
    const r = lookupRemediation("NO_HYBRID_KEX", "Cloudflare");
    expect(r.snippet).not.toContain("ssl_ecdh_curve");
  });
});
