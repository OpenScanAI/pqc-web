// Readiness classification from a ScanResult.
import type { ScanResult } from "./scan";
import { isPq } from "./scan";
import { classifyCipher } from "./ciphers";
import { evaluateCompliance, type ComplianceResult } from "./compliance";
import { scoreScan, levelFor, type BreakdownRow, type ReadinessLevel } from "./rubric";

export interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
  /** Readiness level L0-L4 and the per-check points; points sum to `score`. */
  level: ReadinessLevel;
  breakdown: BreakdownRow[];
  /** Result per policy framework (NIST IR 8547, CNSA 2.0, FIPS 140-3 algorithms). */
  compliance: ComplianceResult[];
}

export function assess(scan: ScanResult): Assessment {
  const a = gradeScan(scan);
  if (a.grade === "UNKNOWN") return { ...a, score: 0, level: "L0", breakdown: [], compliance: [] };
  const { score, breakdown } = scoreScan(scan);
  const serverPq = scan.hybridOnly.ok || isPq(scan.handshake.group);
  return { ...a, score, breakdown, level: levelFor(a.grade, serverPq), compliance: evaluateCompliance(scan) };
}

type GradeOnly = Omit<Assessment, "level" | "breakdown" | "compliance">;

function gradeScan(scan: ScanResult): GradeOnly {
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

  const io = scan.interop;
  if (io) {
    if (io.hrrFailure) upgrade.push("The server answers a ClientHello that offers a hybrid group without a matching key share with a TLS alert instead of a HelloRetryRequest. Fix key-share negotiation.");
    else if (io.hrrRequired) later.push("A client that sends only an X25519 key share needs a HelloRetryRequest to reach the hybrid group (one extra round trip). Browsers that send the hybrid share first avoid it.");
    if (io.splitClientHelloFailure) upgrade.push("The server fails on a ClientHello larger than 1500 bytes or split across TCP segments. Hybrid ML-KEM hellos are about 1.2 KB larger, so look for a middlebox or old TLS stack.");
    if (io.unknownKeyshareFailure) upgrade.push("The server rejects a ClientHello that includes a key share for an unknown group. TLS 1.3 requires servers to ignore it.");
    if (io.hrrFailure === false && io.splitClientHelloFailure === false && io.unknownKeyshareFailure === false) fine.push("Key-share interoperability checks passed (HelloRetryRequest, large ClientHello, unknown key share).");
  }

  if (scan.ciphers) {
    const all = [...scan.ciphers.tls13, ...scan.ciphers.tls12];
    const by = (c: string) => all.filter((n) => classifyCipher(n) === c);
    if (by("weak").length) drop.push(`Weak cipher suites are accepted: ${by("weak").join(", ")}. Turn them off.`);
    if (by("cbc").length) upgrade.push(`Non-AEAD (CBC) cipher suites are accepted: ${by("cbc").join(", ")}. Prefer AES-GCM or ChaCha20-Poly1305.`);
    if (by("no-forward-secrecy").length) upgrade.push(`Cipher suites without forward secrecy are accepted: ${by("no-forward-secrecy").join(", ")}. Prefer ECDHE.`);
    if (scan.ciphers.tls13.length && !scan.ciphers.tls13.includes("TLS_AES_256_GCM_SHA384")) {
      later.push("TLS_AES_256_GCM_SHA384 is not accepted. CNSA 2.0 requires AES-256, and AES-128 has a smaller margin against Grover's algorithm.");
    }
    if (all.length && !by("weak").length) fine.push(`No weak cipher suites among those probed (${all.length} accepted).`);
    later.push("3DES, RC4 and export suites could not be probed: this scanner's OpenSSL does not offer them.");
  }

  if (scan.perAddress && scan.perAddress.length > 1) {
    // Unreachable addresses (e.g. IPv6 with no route) were not measured: never call them lagging.
    const measured = scan.perAddress.filter((a) => a.reachable !== false);
    const unreachable = scan.perAddress.filter((a) => a.reachable === false).map((a) => a.ip);
    if (unreachable.length) later.push(`Could not connect to ${unreachable.join(", ")} from the scanner, so those addresses were not measured.`);
    const pqIps = measured.filter((a) => a.pq).map((a) => a.ip);
    const no13 = measured.filter((a) => !a.tls13).map((a) => a.ip);
    if (pqIps.length > 0 && pqIps.length < measured.length) {
      upgrade.push(
        `Addresses disagree on post-quantum key exchange. Hybrid works on ${pqIps.join(", ")} but not on ${measured.filter((a) => !a.pq).map((a) => a.ip).join(", ")}. Update the lagging nodes.`
      );
    }
    if (no13.length > 0 && no13.length < measured.length) {
      upgrade.push(`TLS 1.3 is missing on ${no13.join(", ")} but present on other addresses.`);
    }
    if (scan.addressesCapped) later.push("More than 8 addresses resolved; only the first 8 were probed.");
  }

  if (scan.groups && serverPq) {
    const accepted = Object.entries(scan.groups).filter(([, ok]) => ok).map(([g]) => g);
    fine.push(`Key exchange groups accepted: ${accepted.join(", ")}.`);
    if (!scan.groups.MLKEM1024 && !scan.groups.SecP384r1MLKEM1024) {
      later.push(
        "No ML-KEM-1024 group is accepted. CNSA 2.0 requires ML-KEM-1024, so this server is not CNSA 2.0 compliant for key exchange."
      );
    }
  }

  if (scan.classicalOnly.ok) {
    fine.push(
      "Classical X25519 is still accepted as a fallback. That is normal for older clients. Do not remove it yet."
    );
  }

  const sig = scan.certSig.toLowerCase();
  if (/ml-dsa|slh-dsa/.test(sig)) {
    fine.push(`Certificate signature is ${scan.certSig}, a post-quantum${sig.includes("composite") ? " composite" : ""} algorithm.`);
  } else if (sig.includes("rsa") || sig.includes("ecdsa")) {
    later.push(
      `Certificate signature is ${scan.certSig}, which is classical. Public certificate authorities do not generally issue post-quantum certificates yet. Watch for ML-DSA certificates. Do not replace this certificate now.`
    );
  }

  // HSTS and HTTP/3 come from one HEAD request; skip when that request failed
  // (edge unknown and no server header means no headers were read).
  if (scan.server !== undefined || scan.edge !== "unknown" || scan.hsts || scan.http3) {
    if (!scan.hsts) upgrade.push("Strict-Transport-Security is missing. Send an HSTS header so browsers keep using HTTPS.");
    else if (scan.hsts.maxAge < 15_552_000) {
      upgrade.push(`HSTS max-age is ${scan.hsts.maxAge} seconds. Use at least 15552000 (180 days).`);
    } else fine.push(`HSTS is set (max-age ${scan.hsts.maxAge}${scan.hsts.includeSubDomains ? ", includeSubDomains" : ""}${scan.hsts.preload ? ", preload" : ""}).`);
    if (scan.http3) later.push("HTTP/3 is advertised. It uses a separate QUIC handshake, and post-quantum support there is not measured by this scan.");
  }

  const c = scan.cert;
  if (c) {
    if (c.chainTrusted === false) upgrade.push(`The certificate chain is not trusted (${c.chainError}). Fix the chain or the certificate.`);
    else if (c.chainTrusted) fine.push("The certificate chain is trusted.");
    if (c.daysToExpiry !== undefined && c.daysToExpiry < 0) drop.push("The certificate has expired. Renew it now.");
    else if (c.daysToExpiry !== undefined && c.daysToExpiry < 30) upgrade.push(`The certificate expires in ${c.daysToExpiry} day(s). Renew it.`);
    const weak =
      (c.publicKeyAlgorithm === "rsa" && c.keyBits !== undefined && c.keyBits < 2048) ||
      (c.publicKeyAlgorithm === "ec" && c.keyBits !== undefined && c.keyBits < 256);
    if (weak) drop.push(`The certificate key is weak (${c.publicKeyAlgorithm} ${c.keyBits}-bit). Replace it.`);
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
