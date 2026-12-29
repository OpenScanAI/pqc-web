import { describe, it, expect } from "vitest";
import { classifyCipher, TLS12_SUITES, TLS13_SUITES } from "@/lib/ciphers";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

describe("classifyCipher", () => {
  it.each([
    ["TLS_AES_256_GCM_SHA384", "strong"],
    ["ECDHE-RSA-CHACHA20-POLY1305", "strong"],
    ["ECDHE-ECDSA-AES128-GCM-SHA256", "strong"],
    ["ECDHE-RSA-AES128-SHA", "cbc"],
    ["ECDHE-RSA-AES256-SHA384", "cbc"],
    ["AES128-GCM-SHA256", "no-forward-secrecy"],
    ["AES256-SHA", "cbc"],
    ["DES-CBC3-SHA", "weak"],
    ["RC4-SHA", "weak"],
    ["EXP-RC4-MD5", "weak"],
  ])("%s is %s", (name, want) => expect(classifyCipher(name)).toBe(want));
  it("covers every candidate", () => {
    for (const n of [...TLS12_SUITES, ...TLS13_SUITES]) expect(classifyCipher(n)).toBeDefined();
  });
});

const scan = (ciphers: ScanResult["ciphers"]): ScanResult => ({
  target: "x:443",
  versions: { "TLS 1.0": { status: "rejected" }, "TLS 1.1": { status: "rejected" }, "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" } },
  handshake: { ok: true, group: "X25519" }, classicalOnly: { ok: true }, hybridOnly: { ok: false },
  certSig: "", issuer: "", validTo: "", edge: "unknown", source: "tls-probe", ciphers,
});

describe("cipher findings", () => {
  it("flags CBC, no-FS and weak suites and the missing AES-256 TLS 1.3 suite", () => {
    const a = assess(scan({ tls13: ["TLS_AES_128_GCM_SHA256"], tls12: ["ECDHE-RSA-AES128-SHA", "AES128-GCM-SHA256", "DES-CBC3-SHA"] }));
    expect(a.drop.join(" ")).toContain("DES-CBC3-SHA");
    expect(a.upgrade.join(" ")).toMatch(/CBC.*ECDHE-RSA-AES128-SHA/);
    expect(a.upgrade.join(" ")).toMatch(/forward secrecy.*AES128-GCM-SHA256/);
    expect(a.later.join(" ")).toMatch(/AES-256/);
  });
  it("reports a clean set as fine", () => {
    const a = assess(scan({ tls13: ["TLS_AES_256_GCM_SHA384"], tls12: ["ECDHE-RSA-AES256-GCM-SHA384"] }));
    expect(a.drop.filter((d) => /cipher/i.test(d))).toEqual([]);
    expect(a.fine.join(" ")).toMatch(/No weak cipher suites/);
  });
});
