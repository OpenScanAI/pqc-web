// Readiness classification from a ScanResult.
import type { ScanResult } from "./scan";
import { isPq } from "./scan";

export interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
}

export function assess(scan: ScanResult): Assessment {
  const v = scan.versions;
  const drop: string[] = [];
  const upgrade: string[] = [];
  const later: string[] = [];
  const fine: string[] = [];

  // Decide reachability first: advice about an endpoint that never answered
  // would be invented (it used to say "Enable TLS 1.3" for a dead host).
  const answered =
    Object.values(v).some((r) => r.status === "accepted" || r.status === "rejected") || scan.handshake.ok;
  if (scan.source !== "radar" && !answered) {
    return {
      grade: "UNKNOWN",
      score: 0,
      label: "Unreachable",
      summary: "The TLS endpoint did not respond to the probes.",
      drop, upgrade, later, fine,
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
  // Negotiating a PQ group by default proves the server supports one, even if
  // the separate forced-hybrid probe failed (for example on a timeout).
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

  if (scan.interop.hrr === true) {
    later.push("The server needs a HelloRetryRequest to agree on the hybrid key exchange. This adds one round trip but does not affect security.");
  }
  if (scan.interop.splitClientHello === false) {
    drop.push("The server or a middlebox fails on a large/split ClientHello. This can break PQ TLS for some clients.");
  }
  if (scan.interop.unknownKeyshare === true) {
    drop.push("The server rejects an unknown key share, which can cause interoperability problems with PQ-capable clients.");
  }

  if (scan.source === "radar") {
    // Only the default key exchange was measured. Grade on that alone and
    // say what was not checked.
    later.push(...(scan.limitations ?? []));
    if (defaultPq) {
      return {
        grade: "A",
        score: 100,
        label: "PQC Ready",
        summary: "The default handshake negotiated hybrid post-quantum key exchange. Legacy protocol support was not measured.",
        drop, upgrade, later, fine,
      };
    }
    return {
      grade: "C",
      score: 40,
      label: "Not PQC Ready",
      summary: "The default handshake used classical key exchange only. Enable hybrid post-quantum key exchange.",
      drop, upgrade, later, fine,
    };
  }

  const oldRejected = v["TLS 1.0"].status === "rejected" && v["TLS 1.1"].status === "rejected";
  const tls13 = v["TLS 1.3"].status === "accepted";
  if (defaultPq && tls13 && oldRejected) {
    return {
      grade: "A",
      score: 100,
      label: "PQC Ready",
      summary: "Hybrid post-quantum key exchange is the default and legacy protocols are off.",
      drop, upgrade, later, fine,
    };
  }
  if (serverPq || (tls13 && oldRejected)) {
    return {
      grade: "B",
      score: 70,
      label: "Partially Ready",
      summary: "Modern TLS is in place. Enable hybrid post-quantum key exchange to be fully ready.",
      drop, upgrade, later, fine,
    };
  }
  return {
    grade: "C",
    score: 40,
    label: "Not PQC Ready",
    summary: "Legacy protocols or classical-only key exchange detected. Migration work is needed.",
    drop, upgrade, later, fine,
  };
}
