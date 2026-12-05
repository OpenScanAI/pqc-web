import { describe, it, expect } from "vitest";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

function baseScan(cert: ScanResult["cert"]): ScanResult {
  return {
    target: "example.com:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "rejected" },
      "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, group: "X25519MLKEM768" },
    classicalOnly: { ok: true },
    hybridOnly: { ok: true },
    cert,
    certSig: cert.sig,
    issuer: cert.issuer,
    validTo: cert.validTo,
    edge: "unknown",
    source: "tls-probe",
  };
}

describe("assess() certificate findings", () => {
  it("flags an invalid certificate chain", () => {
    const a = assess(baseScan({
      sig: "sha256WithRSAEncryption",
      issuer: "Test CA",
      validTo: "Dec 31 23:59:59 2026 GMT",
      keyType: "rsa",
      keyBits: 2048,
      sigAlg: "sha256WithRSAEncryption",
      chainValid: false,
      chainError: "The certificate chain did not validate against the trust store.",
      daysLeft: 100,
    }));
    expect(a.drop.some((m) => m.includes("certificate chain"))).toBe(true);
  });

  it("flags a certificate expiring within 30 days", () => {
    const a = assess(baseScan({
      sig: "sha256WithRSAEncryption",
      issuer: "Test CA",
      validTo: "Dec 31 23:59:59 2026 GMT",
      keyType: "rsa",
      keyBits: 2048,
      sigAlg: "sha256WithRSAEncryption",
      chainValid: true,
      chainError: "",
      daysLeft: 12,
    }));
    expect(a.drop.some((m) => m.includes("expires in 12 days"))).toBe(true);
  });

  it("reports the public key type and size as fine", () => {
    const a = assess(baseScan({
      sig: "sha256WithRSAEncryption",
      issuer: "Test CA",
      validTo: "Dec 31 23:59:59 2026 GMT",
      keyType: "rsa",
      keyBits: 2048,
      sigAlg: "sha256WithRSAEncryption",
      chainValid: true,
      chainError: "",
      daysLeft: 100,
    }));
    expect(a.fine.some((m) => m.includes("rsa 2048-bit"))).toBe(true);
  });
});
