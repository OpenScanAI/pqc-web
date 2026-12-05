import { describe, it, expect } from "vitest";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

function baseResult(): ScanResult {
  return {
    target: "example.com:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" },
      "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, protocol: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", group: "X25519MLKEM768" },
    classicalOnly: { ok: true, measured: true, group: "X25519" },
    hybridOnly: { ok: true, measured: true, group: "X25519MLKEM768" },
    certSig: "ecdsa-with-SHA256",
    issuer: "DigiCert Inc",
    validTo: "Dec 31 2025 GMT",
    edge: "Cloudflare",
    source: "tls-probe",
  };
}

describe("per-address assessment", () => {
  it("flags inconsistency when addresses disagree", () => {
    const result = baseResult();
    result.perAddress = [
      { ip: "104.16.1.1", group: "X25519MLKEM768", tls13: true },
      { ip: "104.16.1.2", group: "X25519", tls13: true },
    ];
    result.inconsistent = true;
    const a = assess(result);
    expect(a.drop.some((f) => f.includes("addresses disagree"))).toBe(true);
  });

  it("does not flag when all addresses agree", () => {
    const result = baseResult();
    result.perAddress = [
      { ip: "104.16.1.1", group: "X25519MLKEM768", tls13: true },
      { ip: "104.16.1.2", group: "X25519MLKEM768", tls13: true },
    ];
    result.inconsistent = false;
    const a = assess(result);
    expect(a.drop.some((f) => f.includes("addresses disagree"))).toBe(false);
  });
});
