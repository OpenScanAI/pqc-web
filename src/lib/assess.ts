// Readiness classification from a ScanResult.
import type { ScanResult } from "./scan";
import { isPq } from "./scan";
import { scoreRubric, type RubricBreakdownItem } from "./rubric";

export interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  level: "L0" | "L1" | "L2" | "L3" | "L4";
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
  breakdown: RubricBreakdownItem[];
  caps: string[];
}

export function assess(scan: ScanResult): Assessment {
  const v = scan.versions;
  const drop: string[] = [];
  const upgrade: string[] = [];
  const later: string[] = [];
  const fine: string[] = [];

  const rubric = scoreRubric(scan);

  if (rubric.grade === "UNKNOWN") {
    return {
      grade: "UNKNOWN",
      score: 0,
      level: "L0",
      label: "Unreachable",
      summary: rubric.summary,
      drop: [],
      upgrade: [],
      later: [],
      fine: [],
      breakdown: rubric.breakdown,
      caps: [],
    };
  }

  for (const label of ["TLS 1.0", "TLS 1.1"] as const) {
    const status = v[label].status;
    if (status === "accepted") drop.push(`${label} is still accepted. Turn it off.`);
    else if (status === "rejected") fine.push(`${label} is rejected.`);
  }

  const tls13Status = v["TLS 1.3"].status;
  if (tls13Status === "accepted") {
    fine.push("TLS 1.3 is accepted.");
  } else if (tls13Status !== "unmeasured") {
    upgrade.push("TLS 1.3 was not accepted. Enable TLS 1.3.");
  }

  const defaultGroup = scan.handshake.group;
  const defaultPq = isPq(defaultGroup);
  const serverPq = scan.hybridOnly.ok || defaultPq;

  if (defaultPq) {
    fine.push(`Default handshake used hybrid post-quantum key exchange (${defaultGroup}).`);
  } else if (serverPq) {
    upgrade.push(
      "The server can do hybrid post-quantum key exchange (X25519MLKEM768), but the default handshake used a classical group. Prefer the hybrid group."
    );
  } else {
    const where = scan.edge !== "unknown" ? scan.edge : "the host or CDN";
    upgrade.push(
      `No hybrid post-quantum key exchange (X25519MLKEM768) was negotiated. Turn it on at ${where}.`
    );
  }

  if (scan.classicalOnly.ok) {
    fine.push(
      "Classical X25519 is still accepted as a fallback. That is normal for older clients. Do not remove it yet."
    );
  }

  const sig = scan.certSig.toLowerCase();
  if (sig.includes("rsa") || sig.includes("ecdsa")) {
    later.push(
      `Certificate signature is ${scan.certSig}, which is classical. Public certificate authorities do not generally issue post-quantum certificates yet. Watch for ML-DSA certificates. Do not replace this certificate now.`
    );
  }

  if (scan.source === "radar") {
    later.push(...(scan.limitations ?? []));
  }

  return {
    grade: rubric.grade,
    score: rubric.score,
    level: rubric.level,
    label: rubric.label,
    summary: rubric.summary,
    drop,
    upgrade,
    later,
    fine,
    breakdown: rubric.breakdown,
    caps: rubric.caps,
  };
}
