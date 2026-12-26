import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { assess } from "@/lib/assess";
import { diffScans, type ChangeKind } from "@/lib/diff";
import type { ScanResult } from "@/lib/scan";

const baseScan: ScanResult = {
  target: "example.com:443",
  versions: {
    "TLS 1.0": { status: "rejected" },
    "TLS 1.1": { status: "rejected" },
    "TLS 1.2": { status: "accepted" },
    "TLS 1.3": { status: "accepted" },
  },
  handshake: { ok: true, protocol: "TLSv1.3", cipher: "TLS_AES_128_GCM_SHA256", group: "X25519MLKEM768" },
  classicalOnly: { ok: true },
  hybridOnly: { ok: true },
  certSig: "ecdsa-with-SHA256",
  issuer: "DigiCert Inc",
  validTo: "Dec 31 2025",
  edge: "Cloudflare",
  source: "tls-probe",
};

const baseAssessment = assess(baseScan);

describe("diffScans", () => {
  it("returns empty when comparing a scan with itself", () => {
    const changes = diffScans({
      previous: { scan: baseScan, assessment: baseAssessment },
      current: { scan: baseScan, assessment: baseAssessment },
    });
    expect(changes).toEqual([]);
  });

  it("detects a protocol status change", () => {
    const current: ScanResult = {
      ...baseScan,
      versions: {
        ...baseScan.versions,
        "TLS 1.0": { status: "accepted" },
      },
    };
    const changes = diffScans({
      previous: { scan: baseScan, assessment: baseAssessment },
      current: { scan: current, assessment: assess(current) },
    });
    const change = changes.find((c) => c.path === "TLS 1.0 status");
    expect(change).toBeDefined();
    expect(change!.kind).toBe("changed");
    expect(change!.before).toContain("rejected");
    expect(change!.after).toContain("accepted");
  });

  it("detects a key exchange group change", () => {
    const current: ScanResult = { ...baseScan, handshake: { ...baseScan.handshake, group: "X25519" } };
    const changes = diffScans({
      previous: { scan: baseScan, assessment: baseAssessment },
      current: { scan: current, assessment: assess(current) },
    });
    const change = changes.find((c) => c.path === "Default key exchange group");
    expect(change).toBeDefined();
    expect(change!.before).toBe("X25519MLKEM768");
    expect(change!.after).toBe("X25519");
  });

  it("detects added and removed findings", () => {
    const prevA = { ...baseAssessment, drop: ["Old issue"] };
    const currA = { ...baseAssessment, drop: ["New issue"] };
    const changes = diffScans({
      previous: { scan: baseScan, assessment: prevA },
      current: { scan: baseScan, assessment: currA },
    });
    expect(changes.some((c) => c.kind === "removed" && c.before === "Old issue")).toBe(true);
    expect(changes.some((c) => c.kind === "added" && c.after === "New issue")).toBe(true);
  });

  it("is symmetric in kind when values are swapped", () => {
    const s1: ScanResult = { ...baseScan, handshake: { ...baseScan.handshake, group: "X25519" } };
    const s2: ScanResult = { ...baseScan, handshake: { ...baseScan.handshake, group: "X25519MLKEM768" } };
    const a1 = assess(s1);
    const a2 = assess(s2);
    const d1 = diffScans({ previous: { scan: s1, assessment: a1 }, current: { scan: s2, assessment: a2 } });
    const d2 = diffScans({ previous: { scan: s2, assessment: a2 }, current: { scan: s1, assessment: a1 } });
    expect(d1.length).toBe(d2.length);
    const kinds1 = d1.map((c) => c.kind).sort();
    const kinds2 = d2.map((c) => c.kind).sort();
    expect(kinds1).toEqual(kinds2);
  });

  it("property: diffScans(x, x) is always empty for randomised scans", () => {
    const version = fc.constantFrom("accepted", "rejected", "unreachable", "unclear", "unmeasured");
    const group = fc.constantFrom("X25519", "X25519MLKEM768", "secp256r1", undefined);
    fc.assert(
      fc.property(version, version, version, version, group, (v10, v11, v12, v13, g) => {
        const scan: ScanResult = {
          ...baseScan,
          versions: {
            "TLS 1.0": { status: v10 },
            "TLS 1.1": { status: v11 },
            "TLS 1.2": { status: v12 },
            "TLS 1.3": { status: v13 },
          },
          handshake: { ok: g !== undefined, group: g },
        };
        const a = assess(scan);
        return diffScans({ previous: { scan, assessment: a }, current: { scan, assessment: a } }).length === 0;
      })
    );
  });
});
