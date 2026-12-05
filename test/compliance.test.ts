import { describe, it, expect } from "vitest";
import { assessCompliance, type ComplianceStatus } from "@/lib/compliance";
import type { ScanResult } from "@/lib/scan";

function scan(partial: Partial<ScanResult> & { versions?: Partial<ScanResult["versions"]> }): ScanResult {
  const { versions: versionsOverride, ...rest } = partial;
  return {
    target: "example.com:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "rejected" },
      "TLS 1.3": { status: "accepted" },
      ...versionsOverride,
    },
    handshake: { ok: true, group: "X25519MLKEM768", ...partial.handshake },
    classicalOnly: { ok: true, ...partial.classicalOnly },
    hybridOnly: { ok: true, ...partial.hybridOnly },
    certSig: "sha256WithRSAEncryption",
    issuer: "Test CA",
    validTo: "2027-01-01",
    edge: "unknown",
    source: "tls-probe",
    ...rest,
  } as ScanResult;
}

function statusFor(result: ReturnType<typeof assessCompliance>, id: string): ComplianceStatus | undefined {
  return result.find((fw) => fw.id === id)?.status;
}

describe("assessCompliance", () => {
  it("passes every framework for a perfect scan", () => {
    const result = assessCompliance(scan({}));
    expect(result.map((r) => [r.id, r.status])).toEqual([
      ["nist-ir-8547", "pass"],
      ["cnsa-2.0", "unknown"],
      ["fips-140-3", "pass"],
    ]);
  });

  it("fails NIST IR 8547 when legacy TLS is accepted", () => {
    const result = assessCompliance(scan({ versions: { "TLS 1.0": { status: "accepted" } } }));
    expect(statusFor(result, "nist-ir-8547")).toBe("fail");
  });

  it("fails NIST IR 8547 when hybrid key exchange is missing", () => {
    const result = assessCompliance(scan({ handshake: { ok: true, group: "X25519" }, hybridOnly: { ok: false } }));
    expect(statusFor(result, "nist-ir-8547")).toBe("fail");
  });

  it("marks CNSA 2.0 unknown because ML-KEM-1024 is not yet enumerated", () => {
    const result = assessCompliance(scan({}));
    expect(statusFor(result, "cnsa-2.0")).toBe("unknown");
  });

  it("marks unmeasured Radar inputs as unknown, not fail", () => {
    const result = assessCompliance(
      scan({
        source: "radar",
        versions: {
          "TLS 1.0": { status: "unmeasured" },
          "TLS 1.1": { status: "unmeasured" },
          "TLS 1.2": { status: "unmeasured" },
          "TLS 1.3": { status: "accepted" },
        },
        handshake: { ok: true, group: "X25519MLKEM768" },
        hybridOnly: { ok: true },
        classicalOnly: { ok: false, measured: false },
        certSig: "",
      })
    );
    expect(statusFor(result, "nist-ir-8547")).toBe("unknown");
    expect(statusFor(result, "fips-140-3")).toBe("unknown");
  });

  it("fails FIPS 140-3 for SHA-1 certificates", () => {
    const result = assessCompliance(scan({ certSig: "sha1WithRSAEncryption" }));
    expect(statusFor(result, "fips-140-3")).toBe("fail");
  });
});
