import { describe, it, expect } from "vitest";
import { evmChainLabel, EVM_CHAINS } from "@/lib/rpc-detect";
import { analyzeHeaders } from "@/lib/rpc-headers";
import { evaluateStandards } from "@/lib/pqc-standards";
import { assessRpc } from "@/lib/rpc-assess";
import { validateRpcUrl, redactRpcUrl, rpcTarget } from "@/lib/rpc-scan";
import type { ScanResult } from "@/lib/scan";
import type { CertAnalysis } from "@/lib/cert";
import type { RpcIdentity } from "@/lib/rpc-detect";

function tlsResult(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    target: "rpc.example:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" },
      "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, protocol: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", group: "X25519" },
    classicalOnly: { ok: true },
    hybridOnly: { ok: false },
    certSig: "ecdsa-with-SHA256",
    issuer: "Test CA",
    validTo: "Jan 1 00:00:00 2027 GMT",
    edge: "Cloudflare",
    source: "tls-probe",
    ...overrides,
  };
}

function cert(overrides: Partial<CertAnalysis> = {}): CertAnalysis {
  return {
    signatureAlgorithm: "ecdsa-with-SHA256",
    pqSignature: false,
    publicKeyAlgorithm: "ec",
    publicKeyDetail: "P-256",
    issuer: "Test CA",
    subject: "CN=rpc.example",
    validFrom: "Jan 1 00:00:00 2026 GMT",
    validTo: "Jan 1 00:00:00 2027 GMT",
    daysToExpiry: 300,
    selfSigned: false,
    chainLength: 3,
    ...overrides,
  };
}

function rpcId(overrides: Partial<RpcIdentity> = {}): RpcIdentity {
  return {
    family: "evm",
    chainId: 50,
    network: "XDC Network",
    clientVersion: "XDC/v2.7.0-stable/linux-amd64/go1.23.12",
    blockHeight: 110000000,
    latencyMs: 200,
    evidence: [{ method: "eth_chainId", value: "0x32" }],
    headers: new Headers(),
    notes: [],
    ...overrides,
  };
}

describe("evmChainLabel", () => {
  it("names well-known chains and falls back numerically", () => {
    expect(evmChainLabel(50)).toBe("XDC Network");
    expect(evmChainLabel(51)).toBe("XDC Apothem Network");
    expect(evmChainLabel(1)).toBe("Ethereum Mainnet");
    expect(evmChainLabel(999999)).toBe("EVM chain 999999");
    expect(EVM_CHAINS[50]).toBe("XDC Network");
  });
});

describe("validateRpcUrl", () => {
  it("accepts https URLs with host, port and path", () => {
    expect(validateRpcUrl("https://rpc.example:8545/v1")).toMatchObject({ host: "rpc.example", port: 8545, path: "/v1" });
    expect(validateRpcUrl("erpc.xinfin.network")).toMatchObject({ host: "erpc.xinfin.network", port: 443 });
  });
  it("rejects plain http and malformed input", () => {
    expect(validateRpcUrl("http://rpc.example").error).toMatch(/http/i);
    expect(validateRpcUrl("not a url").error).toBeTruthy();
    expect(validateRpcUrl("").error).toBeTruthy();
  });
});

describe("analyzeHeaders", () => {
  it("flags missing HSTS as a warning and wildcard CORS as a warning", () => {
    const findings = analyzeHeaders(new Headers({ "access-control-allow-origin": "*" }));
    expect(findings.find((f) => f.header === "Strict-Transport-Security")?.status).toBe("warn");
    expect(findings.find((f) => f.header === "Access-Control-Allow-Origin")?.status).toBe("warn");
  });
  it("accepts strong HSTS as good", () => {
    const findings = analyzeHeaders(new Headers({ "strict-transport-security": "max-age=63072000; includeSubDomains" }));
    expect(findings.find((f) => f.header === "Strict-Transport-Security")?.status).toBe("good");
  });
  it("treats weak HSTS max-age as a warning", () => {
    const findings = analyzeHeaders(new Headers({ "strict-transport-security": "max-age=300" }));
    expect(findings.find((f) => f.header === "Strict-Transport-Security")?.status).toBe("warn");
  });
  it("reports absent CSP as informational for JSON APIs, not a failure", () => {
    const findings = analyzeHeaders(new Headers());
    expect(findings.find((f) => f.header === "Content-Security-Policy")?.status).toBe("info");
  });
});

describe("evaluateStandards", () => {
  it("detects FIPS 203 when the default group is hybrid", () => {
    const findings = evaluateStandards(tlsResult({ handshake: { ok: true, group: "X25519MLKEM768" } }), cert());
    expect(findings.find((f) => f.standard === "FIPS 203")?.status).toBe("detected");
  });
  it("attributes FIPS 203 detection to the edge when TLS is CDN-terminated", () => {
    const findings = evaluateStandards(tlsResult({ handshake: { ok: true, group: "X25519MLKEM768" } }), cert());
    expect(findings.find((f) => f.standard === "FIPS 203")?.evidence).toContain("Cloudflare edge");
  });
  it("leaves FIPS 203 evidence unattributed for direct connections", () => {
    const findings = evaluateStandards(
      tlsResult({ edge: "unknown", handshake: { ok: true, group: "X25519MLKEM768" } }),
      cert()
    );
    expect(findings.find((f) => f.standard === "FIPS 203")?.evidence).not.toContain("edge");
  });
  it("detects FIPS 203 when only the forced hybrid probe succeeded", () => {
    const findings = evaluateStandards(tlsResult({ hybridOnly: { ok: true } }), cert());
    expect(findings.find((f) => f.standard === "FIPS 203")?.status).toBe("detected");
  });
  it("reports FIPS 203 not-detected when the server refused the hybrid group", () => {
    const findings = evaluateStandards(tlsResult(), cert());
    expect(findings.find((f) => f.standard === "FIPS 203")?.status).toBe("not-detected");
  });
  it("reports FIPS 204/205 not-detected for classical certificates without blaming", () => {
    const findings = evaluateStandards(tlsResult(), cert());
    for (const std of ["FIPS 204", "FIPS 205"]) {
      const f = findings.find((x) => x.standard === std);
      expect(f?.status).toBe("not-detected");
      expect(f?.evidence).toMatch(/Public CAs do not issue/);
    }
  });
  it("detects FIPS 204 when a certificate really carries ML-DSA", () => {
    const findings = evaluateStandards(
      tlsResult(),
      cert({ signatureAlgorithm: "ML-DSA-65 (FIPS 204)", pqSignature: true })
    );
    expect(findings.find((f) => f.standard === "FIPS 204")?.status).toBe("detected");
  });
});

describe("assessRpc", () => {
  it("always states the chain-layer limitation", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc: rpcId(),
      headers: analyzeHeaders(new Headers()),
      cert: cert(),
      standards: evaluateStandards(tlsResult(), cert()),
    });
    expect(a.limitations.some((l) => l.includes("Chain-layer cryptography"))).toBe(true);
  });
  it("names the edge in limitations when TLS is gateway-terminated", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc: rpcId(),
      headers: [],
      cert: cert(),
      standards: [],
    });
    expect(a.limitations.some((l) => l.includes("Cloudflare"))).toBe(true);
  });
  it("attributes the grade to the edge, not the node, when TLS is CDN-terminated", () => {
    const a = assessRpc({
      tlsScan: tlsResult({ handshake: { ok: true, group: "X25519MLKEM768" } }),
      rpc: rpcId(),
      headers: [],
      cert: cert(),
      standards: [],
    });
    expect(a.label).toContain("Cloudflare edge");
    expect(a.summary).toContain("origin node's TLS stack is not directly visible");
  });
  it("does not attribute grades to an edge when the host is reached directly", () => {
    const direct = tlsResult({ edge: "unknown", handshake: { ok: true, group: "X25519MLKEM768" } });
    const a = assessRpc({ tlsScan: direct, rpc: rpcId(), headers: [], cert: cert(), standards: [] });
    expect(a.label).not.toContain("edge");
  });
  it("records identity facts as evidence", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc: rpcId(),
      headers: [],
      cert: cert(),
      standards: [],
    });
    expect(a.evidenceLines.some((l) => l.includes("XDC Network"))).toBe(true);
    expect(a.evidenceLines.some((l) => l.includes("chain id 50"))).toBe(true);
  });
  it("notes when no RPC family answered instead of inventing identity", () => {
    const a = assessRpc({
      tlsScan: tlsResult(),
      rpc: rpcId({ family: "unknown", chainId: undefined, network: undefined, evidence: [] }),
      headers: [],
      cert: cert(),
      standards: [],
    });
    expect(a.limitations.some((l) => l.includes("No JSON-RPC family"))).toBe(true);
  });
});

describe("redactRpcUrl", () => {
  it("strips path and query so API keys never reach storage", () => {
    expect(redactRpcUrl("https://host.example/v3/SECRETKEY")).toBe("https://host.example/…");
    expect(redactRpcUrl("https://host.example:8545/?apikey=SECRET")).toBe("https://host.example:8545/…");
    expect(redactRpcUrl("https://host.example")).toBe("https://host.example");
  });
});

describe("rpcTarget", () => {
  it("separates paths on the same host for cache and history", () => {
    expect(rpcTarget("h.example", 443, "/")).toBe("h.example:443");
    const a = rpcTarget("h.example", 443, "/v1/key-a");
    expect(a).not.toBe(rpcTarget("h.example", 443, "/v1/key-b"));
    expect(a).not.toContain("key-a");
  });
});

describe("JSON-RPC errors", () => {
  it("surfaces a rate limit as degraded, and -32601 as unsupported", async () => {
    const { toRpcError, describeRpcError } = await import("@/lib/rpc-detect");
    const rl = toRpcError("eth_blockNumber", { error: { code: -32005, message: "limit", data: "Rate Limit" } })!;
    expect(rl.unsupported).toBe(false);
    expect(describeRpcError(rl)).toMatch(/degraded: eth_blockNumber returned -32005.*Rate Limit/);
    const nf = toRpcError("eth_foo", { error: { code: -32601, message: "not found" } })!;
    expect(describeRpcError(nf)).toContain("not supported");
    expect(toRpcError("x", { result: "0x1" })).toBeUndefined();
  });
});

describe("assessRpc liveness and chain-layer gates (#81)", () => {
  const pqTls = () => tlsResult({ handshake: { ok: true, protocol: "TLSv1.3", cipher: "x", group: "X25519MLKEM768" } });
  const run = (rpc: RpcIdentity, chain?: Parameters<typeof assessRpc>[0]["chainLayer"]) =>
    assessRpc({ tlsScan: pqTls(), rpc, chainLayer: chain, headers: [], cert: cert(), standards: [] });
  const chain = (verdict: "classical" | "not-measured") => ({
    verdict, findings: [], sampleTxs: 0, sampleBlocks: 0, signers: [], evidence: [],
  });

  it("gives UNKNOWN, not B, to an endpoint that is not serving JSON-RPC", () => {
    const a = run(rpcId({ family: "unknown", notes: ["No JSON-RPC family answered (last HTTP status 502)."] }));
    expect(a.grade).toBe("UNKNOWN");
    expect(a.score).toBe(0);
  });
  it("caps A at B when the chain layer is classical", () => {
    expect(run(rpcId(), chain("not-measured")).grade).toBe("A");
    expect(run(rpcId(), chain("classical")).grade).toBe("B");
  });
  it("caps A at B when the endpoint returns JSON-RPC errors", () => {
    const rpc = rpcId({ rpcErrors: [{ method: "eth_blockNumber", code: -32005, message: "Rate Limit", unsupported: false }] });
    expect(run(rpc, chain("not-measured")).grade).toBe("B");
  });
});

describe("rubric on RPC caps", () => {
  it("capped breakdown still sums to the score", () => {
    const a = assessRpc({
      tlsScan: tlsResult({ handshake: { ok: true, protocol: "TLSv1.3", cipher: "x", group: "X25519MLKEM768" } }),
      rpc: rpcId(), headers: [], cert: cert(), standards: [],
      chainLayer: { verdict: "classical", findings: [], sampleTxs: 0, sampleBlocks: 0, signers: [], evidence: [] },
    });
    expect(a.grade).toBe("B");
    expect(a.breakdown.reduce((n, r) => n + r.points, 0)).toBe(a.score);
  });
});

describe("edgeFromHeaders", () => {
  it("does not call nginx or an ELB a CDN edge, but keeps the Server header as a fact", async () => {
    const { edgeFromHeaders } = await import("@/lib/scan");
    expect(edgeFromHeaders(new Headers({ server: "nginx/1.24.0 (Ubuntu)" }))).toEqual({ edge: "unknown", server: "nginx/1.24.0 (Ubuntu)" });
    expect(edgeFromHeaders(new Headers({ server: "awselb/2.0" })).edge).toBe("unknown");
    expect(edgeFromHeaders(new Headers({ "cf-ray": "abc-LHR" })).edge).toBe("Cloudflare");
    expect(edgeFromHeaders(new Headers({ "x-amz-cf-id": "x" })).edge).toBe("CloudFront");
  });
});

describe("certificate findings in assess (#12)", () => {
  it("flags expired, untrusted and weak-key certificates", async () => {
    const { assess } = await import("@/lib/assess");
    const a = assess(tlsResult({ cert: cert({ daysToExpiry: -3, chainTrusted: false, chainError: "CERT_HAS_EXPIRED", publicKeyAlgorithm: "rsa", keyBits: 1024 }) }));
    expect(a.drop.join(" ")).toMatch(/expired/);
    expect(a.drop.join(" ")).toMatch(/weak.*1024/);
    expect(a.upgrade.join(" ")).toMatch(/not trusted.*CERT_HAS_EXPIRED/);
    expect(assess(tlsResult({ cert: cert({ daysToExpiry: 10 }) })).upgrade.join(" ")).toMatch(/expires in 10/);
  });
});

describe("group findings in assess (#5)", () => {
  it("lists accepted groups and notes the CNSA 2.0 gap without ML-KEM-1024", async () => {
    const { assess } = await import("@/lib/assess");
    const pq = { ok: true, protocol: "TLSv1.3", cipher: "x", group: "X25519MLKEM768" };
    const g = { X25519: true, X25519MLKEM768: true, MLKEM1024: false, SecP384r1MLKEM1024: false };
    const a = assess(tlsResult({ handshake: pq, hybridOnly: { ok: true }, groups: g }));
    expect(a.fine.join(" ")).toContain("X25519MLKEM768");
    expect(a.later.join(" ")).toMatch(/CNSA 2.0/);
    const b = assess(tlsResult({ handshake: pq, hybridOnly: { ok: true }, groups: { ...g, MLKEM1024: true } }));
    expect(b.later.join(" ")).not.toMatch(/CNSA 2.0/);
  });
});

describe("per-address consistency (#15)", () => {
  it("warns when one address lacks hybrid PQ", async () => {
    const { assess } = await import("@/lib/assess");
    const pq = { ok: true, protocol: "TLSv1.3", cipher: "x", group: "X25519MLKEM768" };
    const mixed = [
      { ip: "1.1.1.1", tls13: true, pq: true, group: "X25519MLKEM768" },
      { ip: "2.2.2.2", tls13: true, pq: false, group: "X25519" },
    ];
    const a = assess(tlsResult({ handshake: pq, hybridOnly: { ok: true }, perAddress: mixed }));
    expect(a.upgrade.join(" ")).toMatch(/disagree.*1\.1\.1\.1.*2\.2\.2\.2/);
    expect(assess(tlsResult({ handshake: pq, hybridOnly: { ok: true }, perAddress: [mixed[0], { ...mixed[0], ip: "3.3.3.3" }] })).upgrade.join(" ")).not.toMatch(/disagree/);
  });

  it("treats an unreachable address as not measured, not lagging", async () => {
    const { assess } = await import("@/lib/assess");
    const pq = { ok: true, protocol: "TLSv1.3", cipher: "x", group: "X25519MLKEM768" };
    const addrs = [
      { ip: "1.1.1.1", tls13: true, pq: true, group: "X25519MLKEM768", reachable: true },
      { ip: "2001:db8::1", tls13: false, pq: false, reachable: false },
    ];
    const a = assess(tlsResult({ handshake: pq, hybridOnly: { ok: true }, perAddress: addrs }));
    expect(a.upgrade.join(" ")).not.toMatch(/lagging|disagree|TLS 1\.3 is missing/);
    expect(a.later.join(" ")).toMatch(/2001:db8::1.*not measured/);
  });
});

describe("mergeProbe (#3)", () => {
  it("keeps the probe result and notes a Radar disagreement", async () => {
    const { mergeProbe } = await import("@/lib/scan");
    const probe = tlsResult({ hybridOnly: { ok: true }, handshake: { ok: true, group: "X25519MLKEM768" } });
    const radar = tlsResult({ source: "radar", hybridOnly: { ok: false }, handshake: { ok: true, group: "X25519" } });
    const m = mergeProbe(probe, radar);
    expect(m.source).toBe("tls-probe");
    expect(m.limitations?.join(" ")).toMatch(/disagree/);
    expect(mergeProbe(probe, probe).limitations).toEqual([]);
  });
});

describe("HSTS and HTTP/3 (#26)", () => {
  it("parses HSTS and Alt-Svc", async () => {
    const { parseHsts, advertisesHttp3 } = await import("@/lib/scan");
    expect(parseHsts("max-age=31536000; includeSubDomains; preload")).toEqual({ maxAge: 31536000, includeSubDomains: true, preload: true });
    expect(parseHsts('max-age="600"')).toEqual({ maxAge: 600, includeSubDomains: false, preload: false });
    expect(parseHsts("includeSubDomains")).toBeUndefined();
    expect(parseHsts(null)).toBeUndefined();
    expect(advertisesHttp3('h3=":443"; ma=86400, h3-29=":443"')).toBe(true);
    expect(advertisesHttp3('h2=":443"')).toBe(false);
  });
  it("flags missing and short HSTS, notes HTTP/3, and stays quiet when headers were not read", async () => {
    const { assess } = await import("@/lib/assess");
    const none = assess(tlsResult({ edge: "unknown", server: "nginx" }));
    expect(none.upgrade.join(" ")).toMatch(/Strict-Transport-Security is missing/);
    const short = assess(tlsResult({ server: "nginx", hsts: { maxAge: 600, includeSubDomains: false, preload: false }, http3: true }));
    expect(short.upgrade.join(" ")).toMatch(/max-age is 600/);
    expect(short.later.join(" ")).toMatch(/HTTP\/3/);
    const unread = assess(tlsResult({ edge: "unknown" }));
    expect(unread.upgrade.join(" ")).not.toMatch(/Strict-Transport/);
    const good = assess(tlsResult({ server: "nginx", hsts: { maxAge: 31536000, includeSubDomains: true, preload: false } }));
    expect(good.fine.join(" ")).toMatch(/HSTS is set/);
  });
});
