// Maps a scan to named policy frameworks. Each rule is pass / fail / unknown;
// unknown means the input was not measured (for example on the Radar path).
// These check what a TLS endpoint exposes, not module validation (FIPS 140-3
// certificates) or the whole system.
import type { ScanResult } from "./scan";
import { isPq } from "./scan";

export type RuleStatus = "pass" | "fail" | "unknown";

export interface Rule {
  id: string;
  framework: string;
  title: string;
  reference: string;
  check(scan: ScanResult): RuleStatus;
}

export interface ComplianceResult {
  framework: string;
  status: RuleStatus;
  /** Titles of failed rules. */
  failed: string[];
  /** Titles of rules that could not be measured. */
  unknown: string[];
}

const bool = (v: boolean | undefined): RuleStatus => (v === undefined ? "unknown" : v ? "pass" : "fail");
const accepted = (s: ScanResult, v: string): boolean | undefined => {
  const st = s.versions[v]?.status;
  return st === "accepted" ? true : st === "rejected" ? false : undefined;
};
const legacyOff = (s: ScanResult): RuleStatus => {
  const a = [accepted(s, "TLS 1.0"), accepted(s, "TLS 1.1")];
  return a.includes(true) ? "fail" : a.includes(undefined) ? "unknown" : "pass";
};
const hasPq = (s: ScanResult) => s.hybridOnly.ok || isPq(s.handshake.group);
const keyOk = (s: ScanResult, min: { rsa: number; ec: number }): RuleStatus => {
  const c = s.cert;
  if (!c || c.keyBits === undefined) return "unknown";
  if (c.publicKeyAlgorithm === "rsa") return bool(c.keyBits >= min.rsa);
  if (c.publicKeyAlgorithm === "ec") return bool(c.keyBits >= min.ec);
  return "pass";
};

const NIST = "NIST IR 8547";
const CNSA = "NSA CNSA 2.0";
const FIPS = "FIPS 140-3 approved algorithms";

export const RULES: Rule[] = [
  { id: "nist-tls13", framework: NIST, title: "TLS 1.3 is accepted", reference: "NIST SP 800-52 Rev. 2", check: (s) => bool(accepted(s, "TLS 1.3")) },
  {
    id: "nist-pq-kex", framework: NIST, title: "Hybrid or ML-KEM key exchange is available", reference: "NIST IR 8547 (FIPS 203)",
    // A negative probe on the Radar path only covers the default group.
    check: (s) => (hasPq(s) ? "pass" : s.source === "radar" ? "unknown" : "fail"),
  },
  { id: "nist-keysize", framework: NIST, title: "Certificate key is at least 2048-bit RSA or P-256 (112-bit security is deprecated after 2030)", reference: "NIST IR 8547", check: (s) => keyOk(s, { rsa: 2048, ec: 256 }) },
  { id: "cnsa-tls13", framework: CNSA, title: "TLS 1.3 is accepted", reference: "CNSA 2.0 advisory", check: (s) => bool(accepted(s, "TLS 1.3")) },
  { id: "cnsa-legacy", framework: CNSA, title: "TLS 1.0 and 1.1 are rejected", reference: "CNSA 2.0 advisory", check: legacyOff },
  {
    id: "cnsa-mlkem1024", framework: CNSA, title: "An ML-KEM-1024 key exchange group is accepted", reference: "CNSA 2.0 (FIPS 203, level 5)",
    check: (s) => (s.groups ? bool(Boolean(s.groups.MLKEM1024 || s.groups.SecP384r1MLKEM1024)) : "unknown"),
  },
  { id: "cnsa-keysize", framework: CNSA, title: "Certificate key is at least RSA 3072 or P-384", reference: "CNSA 1.0/2.0 transition", check: (s) => keyOk(s, { rsa: 3072, ec: 384 }) },
  { id: "fips-legacy", framework: FIPS, title: "TLS 1.0 and 1.1 are rejected", reference: "NIST SP 800-52 Rev. 2", check: legacyOff },
  {
    id: "fips-sha1", framework: FIPS, title: "Certificate is not signed with SHA-1", reference: "NIST SP 800-131A Rev. 2",
    check: (s) => (s.certSig ? bool(!/sha1/i.test(s.certSig)) : "unknown"),
  },
  { id: "fips-keysize", framework: FIPS, title: "Certificate key is at least 2048-bit RSA or P-256", reference: "NIST SP 800-131A Rev. 2", check: (s) => keyOk(s, { rsa: 2048, ec: 256 }) },
];

export function evaluateCompliance(scan: ScanResult): ComplianceResult[] {
  const frameworks = [...new Set(RULES.map((r) => r.framework))];
  return frameworks.map((framework) => {
    const results = RULES.filter((r) => r.framework === framework).map((r) => ({ r, st: r.check(scan) }));
    const failed = results.filter((x) => x.st === "fail").map((x) => x.r.title);
    const unknown = results.filter((x) => x.st === "unknown").map((x) => x.r.title);
    return { framework, status: failed.length ? "fail" : unknown.length ? "unknown" : "pass", failed, unknown };
  });
}
