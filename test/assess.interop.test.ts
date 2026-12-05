import { describe, it, expect } from "vitest";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

function baseScan(interop: ScanResult["interop"]): ScanResult {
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
    interop,
    certSig: "ecdsa-with-SHA256",
    issuer: "Test CA",
    validTo: "2027-01-01",
    edge: "unknown",
    source: "tls-probe",
  };
}

describe("assess() interop findings", () => {
  it("notes when a HelloRetryRequest is needed", () => {
    const a = assess(baseScan({ hrr: true, splitClientHello: null, unknownKeyshare: null }));
    expect(a.later.some((m) => m.includes("HelloRetryRequest"))).toBe(true);
  });

  it("flags a failing large ClientHello", () => {
    const a = assess(baseScan({ hrr: null, splitClientHello: false, unknownKeyshare: null }));
    expect(a.drop.some((m) => m.includes("large/split ClientHello"))).toBe(true);
  });

  it("flags rejection of unknown key shares", () => {
    const a = assess(baseScan({ hrr: null, splitClientHello: null, unknownKeyshare: true }));
    expect(a.drop.some((m) => m.includes("unknown key share"))).toBe(true);
  });

  it("produces no interop findings when unmeasured", () => {
    const a = assess(baseScan({ hrr: null, splitClientHello: null, unknownKeyshare: null }));
    expect(a.drop.some((m) => m.includes("ClientHello") || m.includes("key share"))).toBe(false);
    expect(a.later.some((m) => m.includes("HelloRetryRequest"))).toBe(false);
  });
});
