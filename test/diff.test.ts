import { describe, it, expect } from "vitest";
import { diffStored, type StoredPayload } from "@/lib/diff";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

function scan(over: Partial<ScanResult> = {}): StoredPayload {
  const s: ScanResult = {
    target: "x:443",
    versions: {
      "TLS 1.0": { status: "rejected" }, "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, group: "X25519" },
    classicalOnly: { ok: true }, hybridOnly: { ok: false },
    certSig: "ecdsa-with-SHA256", issuer: "CA", validTo: "", edge: "unknown", source: "tls-probe",
    ...over,
  };
  return { ...s, assessment: assess(s) };
}

describe("diffStored", () => {
  it("is empty for identical scans", () => {
    const x = scan();
    expect(diffStored(x, x)).toEqual([]);
  });
  it("lists what changed and mirrors it when reversed", () => {
    const before = scan();
    const after = scan({
      versions: { ...before.versions, "TLS 1.1": { status: "accepted" } },
      handshake: { ok: true, group: "X25519MLKEM768" },
      hybridOnly: { ok: true },
      groups: { X25519MLKEM768: true },
    });
    const fwd = diffStored(before, after);
    expect(fwd.map((c) => c.path)).toEqual(expect.arrayContaining(["TLS 1.1 status", "Default key exchange group", "Group X25519MLKEM768 accepted"]));
    const back = diffStored(after, before);
    expect(back.length).toBe(fwd.length);
    for (const c of fwd.filter((c) => c.kind === "changed")) {
      const m = back.find((b) => b.path === c.path)!;
      expect([m.before, m.after]).toEqual([c.after, c.before]);
    }
  });
});
