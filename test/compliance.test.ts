import { describe, it, expect } from "vitest";
import { RULES, evaluateCompliance } from "@/lib/compliance";
import type { ScanResult } from "@/lib/scan";

const base = (over: Partial<ScanResult> = {}): ScanResult => ({
  target: "x:443",
  versions: {
    "TLS 1.0": { status: "rejected" }, "TLS 1.1": { status: "rejected" },
    "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" },
  },
  handshake: { ok: true, group: "X25519MLKEM768" },
  classicalOnly: { ok: true }, hybridOnly: { ok: true },
  certSig: "ecdsa-with-SHA384", issuer: "", validTo: "", edge: "unknown", source: "tls-probe",
  ...over,
});
const cert = (publicKeyAlgorithm: string, keyBits: number) =>
  ({ publicKeyAlgorithm, keyBits }) as ScanResult["cert"];
const status = (id: string, s: ScanResult) => RULES.find((r) => r.id === id)!.check(s);

describe("compliance rules", () => {
  const table: Array<[string, string, ScanResult, "pass" | "fail" | "unknown"]> = [
    ["nist-tls13", "accepted", base(), "pass"],
    ["nist-tls13", "not accepted", base({ versions: { ...base().versions, "TLS 1.3": { status: "rejected" } } }), "fail"],
    ["nist-tls13", "unmeasured", base({ versions: { ...base().versions, "TLS 1.3": { status: "unmeasured" } } }), "unknown"],
    ["nist-pq-kex", "hybrid default", base(), "pass"],
    ["nist-pq-kex", "classical", base({ handshake: { ok: true, group: "X25519" }, hybridOnly: { ok: false } }), "fail"],
    ["nist-pq-kex", "classical on radar", base({ source: "radar", handshake: { ok: true, group: "X25519" }, hybridOnly: { ok: false } }), "unknown"],
    ["cnsa-mlkem1024", "no groups measured", base(), "unknown"],
    ["cnsa-mlkem1024", "only 768", base({ groups: { X25519MLKEM768: true, MLKEM1024: false, SecP384r1MLKEM1024: false } }), "fail"],
    ["cnsa-mlkem1024", "1024 hybrid", base({ groups: { SecP384r1MLKEM1024: true } }), "pass"],
    ["cnsa-legacy", "TLS 1.1 on", base({ versions: { ...base().versions, "TLS 1.1": { status: "accepted" } } }), "fail"],
    ["cnsa-keysize", "RSA 2048", base({ cert: cert("rsa", 2048) }), "fail"],
    ["cnsa-keysize", "P-384", base({ cert: cert("ec", 384) }), "pass"],
    ["cnsa-keysize", "no cert", base(), "unknown"],
    ["fips-sha1", "sha1", base({ certSig: "sha1WithRSAEncryption" }), "fail"],
    ["fips-sha1", "no cert sig", base({ certSig: "" }), "unknown"],
    ["fips-keysize", "RSA 1024", base({ cert: cert("rsa", 1024) }), "fail"],
  ];
  it.each(table)("%s: %s -> %s", (id, _name, scan, want) => expect(status(id, scan)).toBe(want));

  it("summarises per framework: fail beats unknown beats pass", () => {
    const r = evaluateCompliance(base({ cert: cert("rsa", 2048) }));
    expect(r.find((x) => x.framework === "NSA CNSA 2.0")).toMatchObject({ status: "fail" });
    expect(r.find((x) => x.framework === "NIST IR 8547")?.status).toBe("pass");
    expect(evaluateCompliance(base()).find((x) => x.framework === "NSA CNSA 2.0")?.status).toBe("unknown");
  });
});
