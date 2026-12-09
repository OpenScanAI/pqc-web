import { describe, it, expect } from "vitest";
import { classifyTxSignature } from "@/lib/chain-layer";
import { assessRpc } from "@/lib/rpc-assess";
import type { ChainLayerResult } from "@/lib/chain-layer";
import type { ScanResult } from "@/lib/scan";
import type { CertAnalysis } from "@/lib/cert";
import type { RpcIdentity } from "@/lib/rpc-detect";

const R32 = "0x" + "ab".repeat(32);
const S32 = "0x" + "cd".repeat(32);

describe("classifyTxSignature", () => {
  it("recognizes EIP-155 legacy signatures and verifies the chainId math", () => {
    // v = 5051*2+35 = 10137 = 0x2799 (measured on the xone devnet).
    const f = classifyTxSignature({ hash: "0x1", type: "0x0", v: "0x2799", r: R32, s: S32 }, 5051);
    expect(f.scheme).toBe("secp256k1-ecdsa");
    expect(f.detail).toContain("5051");
  });
  it("recognizes pre-EIP-155 signatures", () => {
    const f = classifyTxSignature({ hash: "0x1", type: "0x0", v: "0x1b", r: R32, s: S32 }, 1);
    expect(f.scheme).toBe("secp256k1-ecdsa");
  });
  it("recognizes typed transactions (EIP-1559)", () => {
    const f = classifyTxSignature({ hash: "0x1", type: "0x2", yParity: "0x1", r: R32, s: S32 }, 1);
    expect(f.scheme).toBe("secp256k1-ecdsa");
    expect(f.detail).toContain("0x2");
  });
  it("flags oversized signature fields as unusual — a PQ signature cannot hide in r/s", () => {
    const big = "0x" + "ef".repeat(64);
    const f = classifyTxSignature({ hash: "0x1", type: "0x0", v: "0x2799", r: big, s: S32 }, 5051);
    expect(f.scheme).toBe("unusual");
    expect(f.detail).toContain("oversized");
  });
  it("flags a v that matches neither EIP-155 nor pre-EIP-155", () => {
    const f = classifyTxSignature({ hash: "0x1", type: "0x0", v: "0xff", r: R32, s: S32 }, 5051);
    expect(f.scheme).toBe("unusual");
  });
  it("flags transactions without signature fields", () => {
    const f = classifyTxSignature({ hash: "0x1", type: "0x0" }, 5051);
    expect(f.scheme).toBe("unusual");
  });
});

function tlsResult(): ScanResult {
  return {
    target: "rpc.example:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" },
      "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, group: "X25519" },
    classicalOnly: { ok: true },
    hybridOnly: { ok: false },
    certSig: "ecdsa-with-SHA256",
    issuer: "Test CA",
    validTo: "",
    edge: "unknown",
    source: "tls-probe",
  };
}

const rpc: RpcIdentity = {
  family: "evm",
  chainId: 5051,
  network: "EVM chain 5051",
  evidence: [],
  headers: new Headers(),
  notes: [],
};

const cert: CertAnalysis = {
  signatureAlgorithm: "ecdsa-with-SHA256",
  pqSignature: false,
  publicKeyAlgorithm: "ec",
  issuer: "Test CA",
  subject: "CN=x",
  validFrom: "",
  validTo: "",
  selfSigned: false,
  chainLength: 3,
};

function chainLayer(overrides: Partial<ChainLayerResult>): ChainLayerResult {
  return {
    verdict: "classical",
    findings: [],
    sampleTxs: 4,
    sampleBlocks: 24,
    signers: ["0xabc"],
    latestBlock: 28747,
    latestBlockAgeSec: 5,
    blockCadenceSec: 2,
    evidence: ["All 4 sampled transaction(s) in the last 24 blocks use classical secp256k1 ECDSA signatures."],
    caveat: "Sampling is not exhaustive.",
    ...overrides,
  };
}

describe("assessRpc chain-layer integration", () => {
  it("reports measured chain-layer evidence instead of the blanket limitation", () => {
    const a = assessRpc({ tlsScan: tlsResult(), rpc, chainLayer: chainLayer({}), headers: [], cert, standards: [] });
    expect(a.evidenceLines.some((l) => l.includes("secp256k1 ECDSA"))).toBe(true);
    expect(a.evidenceLines.some((l) => l.includes("Chain is live"))).toBe(true);
    expect(a.limitations).toContain("Sampling is not exhaustive.");
    expect(a.limitations.some((l) => l.includes("cannot be measured"))).toBe(false);
  });
  it("falls back to the blanket limitation when inspection did not run", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc,
      chainLayer: chainLayer({ verdict: "not-measured", caveat: undefined, evidence: [], sampleTxs: 0 }),
      headers: [],
      cert,
      standards: [],
    });
    expect(a.limitations.some((l) => l.includes("cannot be measured"))).toBe(true);
  });
  it("reports not-observable chains without inventing a verdict", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc,
      chainLayer: chainLayer({
        verdict: "not-observable",
        sampleTxs: 0,
        evidence: ["Last 24 blocks contained no transactions to inspect."],
      }),
      headers: [],
      cert,
      standards: [],
    });
    expect(a.evidenceLines.some((l) => l.includes("no transactions"))).toBe(true);
  });
});
