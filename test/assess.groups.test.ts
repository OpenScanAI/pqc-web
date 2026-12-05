import { describe, it, expect } from "vitest";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

function baseScan(groups: ScanResult["groups"]): ScanResult {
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
    groups,
    certSig: "ecdsa-with-SHA256",
    issuer: "Test CA",
    validTo: "2027-01-01",
    edge: "unknown",
    source: "tls-probe",
  };
}

describe("assess() group findings", () => {
  it("notes when ML-KEM-1024 is not offered", () => {
    const a = assess(baseScan({ X25519MLKEM768: "accepted", MLKEM1024: "rejected", X25519: "accepted" }));
    expect(a.later.some((m) => m.includes("ML-KEM-1024"))).toBe(true);
  });

  it("does not note ML-KEM-1024 when it is accepted", () => {
    const a = assess(baseScan({ X25519MLKEM768: "accepted", MLKEM1024: "accepted", X25519: "accepted" }));
    expect(a.later.some((m) => m.includes("ML-KEM-1024"))).toBe(false);
  });

  it("does not note ML-KEM-1024 when groups are unmeasured", () => {
    const a = assess(baseScan({ X25519MLKEM768: "accepted" }));
    expect(a.later.some((m) => m.includes("ML-KEM-1024"))).toBe(false);
  });
});
