// NIST PQC standards (FIPS 203/204/205) evaluation from probe evidence.
// Every claim is backed by a measured probe; absence is reported as such,
// never as a failure to find what cannot exist yet.
import { isPq, type ScanResult } from "./scan";
import type { CertAnalysis } from "./cert";

export type StandardStatus = "detected" | "not-detected" | "not-measured";

export interface StandardFinding {
  standard: string;
  algorithm: string;
  status: StandardStatus;
  evidence: string;
}

export function evaluateStandards(tlsScan: ScanResult, cert: CertAnalysis | null): StandardFinding[] {
  const findings: StandardFinding[] = [];

  // FIPS 203 ML-KEM: visible as a TLS 1.3 key-exchange group
  // (X25519MLKEM768 = hybrid ML-KEM-768). When TLS is terminated at a CDN
  // edge, the capability belongs to the edge and must be attributed to it.
  const edgeNote =
    tlsScan.edge !== "unknown"
      ? ` Measured at the ${tlsScan.edge} edge that terminates TLS for this endpoint; the origin node's TLS stack is not directly visible.`
      : "";
  const defaultGroup = tlsScan.handshake.group;
  if (isPq(defaultGroup)) {
    findings.push({
      standard: "FIPS 203",
      algorithm: "ML-KEM",
      status: "detected",
      evidence: `Default TLS handshake negotiated ${defaultGroup} (hybrid ML-KEM-768 key exchange).${edgeNote}`,
    });
  } else if (tlsScan.hybridOnly.ok) {
    findings.push({
      standard: "FIPS 203",
      algorithm: "ML-KEM",
      status: "detected",
      evidence: `Server accepted a hybrid-only X25519MLKEM768 handshake (ML-KEM-768), though the default handshake used a classical group.${edgeNote}`,
    });
  } else if (tlsScan.hybridOnly.measured === false) {
    findings.push({
      standard: "FIPS 203",
      algorithm: "ML-KEM",
      status: "not-measured",
      evidence: "The hybrid-group probe could not run on this deployment.",
    });
  } else {
    findings.push({
      standard: "FIPS 203",
      algorithm: "ML-KEM",
      status: "not-detected",
      evidence: "Server rejected the forced X25519MLKEM768 handshake; no ML-KEM key exchange was observed.",
    });
  }

  // FIPS 204 ML-DSA / FIPS 205 SLH-DSA: would appear as the certificate
  // signature algorithm. Public CAs do not issue these yet.
  for (const [standard, algorithm, match] of [
    ["FIPS 204", "ML-DSA", cert?.signatureAlgorithm.includes("ML-DSA") ?? false],
    ["FIPS 205", "SLH-DSA", cert?.signatureAlgorithm.includes("SLH-DSA") ?? false],
  ] as const) {
    if (!cert) {
      findings.push({ standard, algorithm, status: "not-measured", evidence: "Certificate could not be retrieved." });
    } else if (match && cert.pqSignature) {
      findings.push({
        standard,
        algorithm,
        status: "detected",
        evidence: `Certificate is signed with ${cert.signatureAlgorithm}.`,
      });
    } else {
      findings.push({
        standard,
        algorithm,
        status: "not-detected",
        evidence: `Certificate signature is ${cert.signatureAlgorithm || "unrecognized"} (classical). Public CAs do not issue ${algorithm} certificates yet; this is expected today.`,
      });
    }
  }

  return findings;
}
