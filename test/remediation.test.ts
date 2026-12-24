import { describe, it, expect } from "vitest";
import { SNIPPETS, remediationFor, findingCodes, detectStack, type FindingCode } from "@/lib/remediation";
import type { ScanResult } from "@/lib/scan";

const scan = (over: Partial<ScanResult> = {}): ScanResult => ({
  target: "x:443",
  versions: {
    "TLS 1.0": { status: "accepted" }, "TLS 1.1": { status: "accepted" },
    "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "rejected" },
  },
  handshake: { ok: true, group: "X25519" },
  classicalOnly: { ok: true }, hybridOnly: { ok: false },
  certSig: "", issuer: "", validTo: "", edge: "unknown", source: "tls-probe",
  ...over,
});

describe("remediation", () => {
  it("has a generic snippet for every finding code", () => {
    const codes: FindingCode[] = ["PQ_KEX_MISSING", "PQ_KEX_NOT_DEFAULT", "LEGACY_TLS10", "LEGACY_TLS11", "TLS13_MISSING"];
    for (const code of codes) expect(SNIPPETS[code].generic.length).toBeGreaterThan(0);
  });
  it("lists the codes present and picks the detected server", () => {
    const s = scan({ server: "nginx/1.24.0 (Ubuntu)" });
    expect(findingCodes(s)).toEqual(["LEGACY_TLS10", "LEGACY_TLS11", "TLS13_MISSING", "PQ_KEX_MISSING"]);
    const pq = remediationFor(s).find((r) => r.code === "PQ_KEX_MISSING")!;
    expect(pq.stack).toBe("nginx");
    expect(pq.snippet).toContain("ssl_ecdh_curve X25519MLKEM768");
  });
  it("attributes only on a CDN edge or a known Server header", () => {
    expect(detectStack({ edge: "Cloudflare" })).toBe("cloudflare");
    expect(detectStack({ edge: "unknown", server: "awselb/2.0" })).toBe("generic");
  });
  it("is empty for a fully ready endpoint", () => {
    const ok = scan({
      versions: { "TLS 1.0": { status: "rejected" }, "TLS 1.1": { status: "rejected" }, "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" } },
      handshake: { ok: true, group: "X25519MLKEM768" },
    });
    expect(remediationFor(ok)).toEqual([]);
  });
});
