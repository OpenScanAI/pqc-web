// Quantum-readiness assessment for blockchain RPC endpoints.
// Grades the transport layer (reusing the domain-scanner logic) and adds
// RPC-specific evidence: endpoint identity, headers, certificate detail.
// The chain layer (transaction signatures) is out of scope and always
// stated as a limitation.
import { assess, type Assessment } from "./assess";
import type { ScanResult } from "./scan";
import { describeRpcError, type RpcIdentity } from "./rpc-detect";
import type { HeaderFinding } from "./rpc-headers";
import type { CertAnalysis } from "./cert";
import type { StandardFinding } from "./pqc-standards";
import type { ChainLayerResult } from "./chain-layer";

export interface RpcAssessment extends Assessment {
  /** Per-area measured facts shown as the report's evidence section. */
  evidenceLines: string[];
  /** What this scan could not determine. Always non-empty by design. */
  limitations: string[];
}

export function assessRpc(input: {
  tlsScan: ScanResult;
  rpc: RpcIdentity;
  chainLayer?: ChainLayerResult;
  headers: HeaderFinding[];
  cert: CertAnalysis | null;
  standards: StandardFinding[];
}): RpcAssessment {
  const { tlsScan, rpc, chainLayer, headers, cert, standards } = input;
  const base = assess(tlsScan);

  const evidenceLines: string[] = [];
  const limitations: string[] = [];

  // Identity evidence.
  if (rpc.family !== "unknown") {
    evidenceLines.push(
      `Endpoint identifies as ${rpc.network ?? rpc.family}${rpc.clientVersion ? ` running ${rpc.clientVersion}` : ""}.`
    );
    if (rpc.chainId !== undefined) evidenceLines.push(`EVM chain id ${rpc.chainId} reported by eth_chainId.`);
    if (rpc.blockHeight !== undefined) evidenceLines.push(`Node reported block height ${rpc.blockHeight.toLocaleString("en-US")}; the endpoint is live.`);
  } else if (rpc.requiresAuth) {
    limitations.push("The endpoint demands authentication; RPC methods were not probed.");
  } else {
    limitations.push("No JSON-RPC family (EVM, Solana, Substrate) answered; identity could not be confirmed.");
  }

  // JSON-RPC errors (rate limit, auth, upstream failure) are findings, not silence.
  const seen = new Set<string>();
  for (const e of [...(rpc.rpcErrors ?? []), ...(chainLayer?.rpcErrors ?? [])]) {
    const line = describeRpcError(e);
    if (!seen.has(line)) {
      seen.add(line);
      (e.unsupported ? limitations : evidenceLines).push(line);
    }
  }

  // Transport evidence comes from the base assessment lists; copy the
  // positives into evidence so the report has one place with the facts.
  evidenceLines.push(...base.fine);

  // Certificate evidence.
  if (cert) {
    evidenceLines.push(
      `Certificate: ${cert.publicKeyAlgorithm || "unknown"}${cert.publicKeyDetail ? ` ${cert.publicKeyDetail}` : ""} public key, signed with ${cert.signatureAlgorithm || "an unrecognized algorithm"}, issued by ${cert.issuer || "unknown"}.`
    );
    if (cert.daysToExpiry !== undefined && cert.daysToExpiry < 30) {
      evidenceLines.push(`Certificate expires in ${cert.daysToExpiry} day(s) — renewal is due soon.`);
    }
    if (cert.selfSigned) {
      evidenceLines.push("Certificate appears self-signed; clients must pin or trust it explicitly.");
    }
  }

  // Standards evidence.
  for (const s of standards) evidenceLines.push(`${s.standard} (${s.algorithm}): ${s.evidence}`);

  // Header warnings are evidence too.
  for (const h of headers.filter((f) => f.status === "warn" || f.status === "bad")) {
    evidenceLines.push(`${h.header}: ${h.note}`);
  }

  // Honest framing of what transport facts mean for an RPC endpoint.
  let label = base.label;
  let summary = base.summary;
  if (tlsScan.edge !== "unknown") {
    // The grade must not be misread as a property of the node: TLS — and
    // with it any hybrid PQC key exchange — is provided by the CDN edge.
    label = `${base.label} · ${tlsScan.edge} edge`;
    summary = `${base.summary} Measured at the ${tlsScan.edge} edge that terminates TLS for this endpoint; the origin node's TLS stack is not directly visible.`;
    limitations.push(
      `TLS is terminated at the ${tlsScan.edge} edge, not necessarily at the node itself. Transport findings describe the gateway the public endpoint is fronted by.`
    );
  }
  // Chain-layer evidence: measured when the family supports inspection,
  // an explicit limitation otherwise.
  if (chainLayer && chainLayer.verdict !== "not-measured") {
    if (chainLayer.latestBlock !== undefined) {
      const age =
        chainLayer.latestBlockAgeSec !== undefined
          ? `, latest block ${chainLayer.latestBlockAgeSec}s old`
          : "";
      const cadence =
        chainLayer.blockCadenceSec !== undefined ? `, ~${chainLayer.blockCadenceSec}s block time` : "";
      evidenceLines.push(`Chain is live: block ${chainLayer.latestBlock.toLocaleString("en-US")}${age}${cadence}.`);
    }
    evidenceLines.push(...chainLayer.evidence);
    if (chainLayer.caveat) limitations.push(chainLayer.caveat);
  } else {
    limitations.push(
      chainLayer?.caveat ??
        "Chain-layer cryptography (transaction signatures such as secp256k1 ECDSA or Ed25519) cannot be measured over RPC or TLS and is not covered by this grade."
    );
  }
  if (tlsScan.edge === "unknown" && tlsScan.server) {
    evidenceLines.push(`HTTP Server header: ${tlsScan.server}. This makes no claim about where TLS terminates.`);
  }
  limitations.push(...(tlsScan.limitations ?? []));

  let grade = base.grade;
  let score = base.score;
  let breakdown = base.breakdown;
  let level = base.level;

  // Liveness gate: a transport grade says nothing about an endpoint that is
  // not a working JSON-RPC service (dead, 5xx, auth wall, wrong protocol).
  if (rpc.family === "unknown") {
    const why = rpc.requiresAuth ? "demands authentication" : rpc.notes[0] ?? "did not answer as a JSON-RPC endpoint";
    return {
      ...base,
      grade: "UNKNOWN",
      score: 0,
      level: "L0",
      breakdown: [],
      compliance: [],
      label: "Not a working RPC endpoint",
      summary: `${rpc.requiresAuth ? "The endpoint " : ""}${why.replace(/\.$/, "")}. No readiness grade is given for an endpoint that is not serving JSON-RPC.`,
      evidenceLines,
      limitations,
    };
  }

  // Caps: an A means transport AND chain layer are ready. Classical or
  // unusual transaction signatures, or an endpoint failing its own calls,
  // hold the grade at B (full rubric: issue #13).
  if (grade === "A") {
    const failing = [...(rpc.rpcErrors ?? []), ...(chainLayer?.rpcErrors ?? [])].some((e) => !e.unsupported);
    const capReason =
      chainLayer?.verdict === "classical" || chainLayer?.verdict === "unusual"
        ? `chain-layer verdict is ${chainLayer.verdict}`
        : failing
          ? "the endpoint returned JSON-RPC errors (degraded)"
          : undefined;
    if (capReason) {
      grade = "B";
      score = Math.min(score, 89);
      breakdown = [...breakdown, { check: `Cap: ${capReason}`, points: score - base.score, max: 0 }];
      level = "L3";
      label = `Partially Ready${label.slice(base.label.length)}`;
      summary = `Transport is PQC-ready, but the grade is capped at B: ${capReason}.`;
    }
  }

  return { ...base, grade, score, breakdown, level, label, summary, evidenceLines, limitations };
}
