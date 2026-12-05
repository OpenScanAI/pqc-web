// Compliance mapping for NIST IR 8547, NSA CNSA 2.0 and FIPS 140-3.
// Rules return pass/fail/unknown so unmeasured inputs never produce a false fail.

import type { ScanResult } from "./scan";
import { isPq } from "./scan";

export type ComplianceStatus = "pass" | "fail" | "unknown";

export interface ComplianceRule {
  id: string;
  text: string;
  reference: string;
  check(scan: ScanResult): ComplianceStatus;
}

export interface ComplianceFramework {
  id: string;
  framework: string;
  status: ComplianceStatus;
  failed: string[];
  references: string[];
}

function isMeasured(scan: ScanResult, label: "TLS 1.0" | "TLS 1.1" | "TLS 1.3"): boolean {
  return scan.versions[label].status !== "unmeasured";
}

const RULES: ComplianceRule[] = [
  // NIST IR 8547 transition guidance for post-quantum cryptography.
  {
    id: "nist-hybrid-kex",
    text: "TLS 1.3 default handshake uses a hybrid post-quantum key exchange group",
    reference: "NIST IR 8547 §3 (transition to PQC key establishment)",
    check(scan) {
      if (scan.source === "radar") {
        // Radar measures the negotiated key exchange but not the full handshake.
        return isPq(scan.handshake.group) ? "pass" : "fail";
      }
      if (!isMeasured(scan, "TLS 1.3")) return "unknown";
      if (scan.versions["TLS 1.3"].status !== "accepted") return "fail";
      return isPq(scan.handshake.group) ? "pass" : "fail";
    },
  },
  {
    id: "nist-legacy-off",
    text: "TLS 1.0 and TLS 1.1 are disabled",
    reference: "NIST IR 8547 §4 (deprecation of legacy algorithms)",
    check(scan) {
      const v10 = scan.versions["TLS 1.0"].status;
      const v11 = scan.versions["TLS 1.1"].status;
      if (v10 === "unmeasured" && v11 === "unmeasured") return "unknown";
      if (v10 === "accepted" || v11 === "accepted") return "fail";
      if (v10 === "rejected" && v11 === "rejected") return "pass";
      return "unknown";
    },
  },

  // NSA CNSA 2.0: TLS 1.3 with ML-KEM-1024.
  {
    id: "cnsa-tls13",
    text: "TLS 1.3 is accepted",
    reference: "NSA CNSA 2.0 (TLS 1.3 requirement)",
    check(scan) {
      if (!isMeasured(scan, "TLS 1.3")) return "unknown";
      return scan.versions["TLS 1.3"].status === "accepted" ? "pass" : "fail";
    },
  },
  {
    id: "cnsa-mlkem1024",
    text: "ML-KEM-1024 key exchange is offered",
    reference: "NSA CNSA 2.0 (ML-KEM-1024 key establishment)",
    check() {
      // The scanner does not yet enumerate every group (see GAP-0003).
      return "unknown";
    },
  },

  // FIPS 140-3 approved algorithms.
  {
    id: "fips-tls13",
    text: "TLS 1.3 is accepted",
    reference: "FIPS 140-3 IG (approved TLS versions)",
    check(scan) {
      if (!isMeasured(scan, "TLS 1.3")) return "unknown";
      return scan.versions["TLS 1.3"].status === "accepted" ? "pass" : "fail";
    },
  },
  {
    id: "fips-cert",
    text: "Certificate signature uses a FIPS-approved algorithm",
    reference: "FIPS 140-3 (approved security functions)",
    check(scan) {
      if (!scan.certSig) return scan.source === "radar" ? "unknown" : "unknown";
      const sig = scan.certSig.toLowerCase();
      // RSA with SHA-256/384 and ECDSA with P-256/P-384 are FIPS-approved.
      // ML-DSA is not yet widely issued by public CAs.
      if (sig.includes("sha1")) return "fail";
      if (sig.includes("rsa") || sig.includes("ecdsa")) return "pass";
      return "unknown";
    },
  },
];

const FRAMEWORKS: { id: string; framework: string; ruleIds: string[] }[] = [
  { id: "nist-ir-8547", framework: "NIST IR 8547", ruleIds: ["nist-hybrid-kex", "nist-legacy-off"] },
  { id: "cnsa-2.0", framework: "NSA CNSA 2.0", ruleIds: ["cnsa-tls13", "cnsa-mlkem1024"] },
  { id: "fips-140-3", framework: "FIPS 140-3", ruleIds: ["fips-tls13", "fips-cert"] },
];

export function assessCompliance(scan: ScanResult): ComplianceFramework[] {
  const results: ComplianceFramework[] = [];

  for (const fw of FRAMEWORKS) {
    let status: ComplianceStatus = "pass";
    const failed: string[] = [];
    const references: string[] = [];

    for (const ruleId of fw.ruleIds) {
      const rule = RULES.find((r) => r.id === ruleId);
      if (!rule) continue;
      const result = rule.check(scan);
      if (result === "fail") {
        status = "fail";
        failed.push(rule.text);
        references.push(rule.reference);
      } else if (result === "unknown" && status !== "fail") {
        status = "unknown";
      }
    }

    results.push({ id: fw.id, framework: fw.framework, status, failed, references });
  }

  return results;
}
