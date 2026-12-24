// Orchestrates a full RPC endpoint scan: URL validation, SSRF guard,
// JSON-RPC detection, TLS probe, certificate analysis, header analysis,
// NIST standards evaluation and the readiness assessment.
import { createHash } from "node:crypto";
import { scan, resolvePublic, TargetRefusedError, type ScanResult } from "./scan";
import { detectRpc, type RpcIdentity } from "./rpc-detect";
import { analyzeHeaders, type HeaderFinding } from "./rpc-headers";
import { analyzeCert, type CertAnalysis } from "./cert";
import { evaluateStandards, type StandardFinding } from "./pqc-standards";
import { assessRpc, type RpcAssessment } from "./rpc-assess";
import { inspectChainLayer, type ChainLayerResult } from "./chain-layer";

export interface RpcScanResult {
  ok: true;
  target: string;
  url: string;
  scannedAt: string;
  rpc: RpcIdentity;
  chainLayer: ChainLayerResult;
  tls: ScanResult;
  headers: HeaderFinding[];
  cert: CertAnalysis | null;
  standards: StandardFinding[];
  assessment: RpcAssessment;
}

const URL_RE = /^https:\/\/(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*(:\d{1,5})?(\/[^\s]*)?$/i;

export function validateRpcUrl(raw: string): { url?: string; host?: string; port?: number; path?: string; error?: string } {
  const input = raw.trim();
  if (!input) return { error: "RPC URL is required." };
  const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  if (/^http:\/\//i.test(withScheme)) {
    return { error: "Plain HTTP endpoints carry no TLS to analyse. Provide the https:// URL." };
  }
  if (!URL_RE.test(withScheme)) return { error: "Invalid RPC URL." };
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { error: "Invalid RPC URL." };
  }
  const port = parsed.port ? Number(parsed.port) : 443;
  if (port < 1 || port > 65535) return { error: "Invalid port." };
  const path = parsed.pathname === "/" ? "/" : parsed.pathname + parsed.search;
  return { url: withScheme, host: parsed.hostname.toLowerCase(), port, path };
}

/** Drop path and query (API keys live there) so the URL is safe to store or return. */
export function redactRpcUrl(url: string): string {
  const u = new URL(url);
  const hasSecret = u.pathname !== "/" || u.search !== "";
  return `${u.protocol}//${u.host}${hasSecret ? "/…" : ""}`;
}

/** Cache/history key: host:port, plus a short hash of path+query when present. */
export function rpcTarget(host: string, port: number, path: string): string {
  const base = `${host}:${port}`;
  return path === "/" ? base : `${base}#${createHash("sha256").update(path).digest("hex").slice(0, 8)}`;
}

export async function rpcScan(rawUrl: string): Promise<RpcScanResult> {
  const { url, host, port, path, error } = validateRpcUrl(rawUrl);
  if (error || !url || !host || !port || !path) {
    throw new TargetRefusedError(error ?? "Invalid RPC URL.");
  }

  const resolution = await resolvePublic(host);
  if (!resolution.ok || !resolution.addresses) {
    throw new TargetRefusedError(resolution.reason ?? "Host could not be resolved.");
  }
  const pin = { host, addr: resolution.addresses[0] };

  // TLS scan re-resolves the same host; both layers pin the first public
  // address independently, so neither can be rebound between checks.
  const [tls, rpc, cert] = await Promise.all([
    scan(`${host}:${port}`),
    detectRpc(pin, port, path),
    analyzeCert(pin, port),
  ]);

  // Chain-layer inspection is EVM-only for now; other families report
  // not-measured rather than guess at their transaction formats.
  const chainLayer: ChainLayerResult =
    rpc.family === "evm"
      ? await inspectChainLayer(pin, port, path, rpc.chainId).catch(() => ({
          verdict: "not-measured" as const,
          findings: [],
          sampleTxs: 0,
          sampleBlocks: 0,
          signers: [],
          evidence: [],
          caveat: "Chain-layer inspection failed.",
        }))
      : {
          verdict: "not-measured" as const,
          findings: [],
          sampleTxs: 0,
          sampleBlocks: 0,
          signers: [],
          evidence: [],
          caveat: `Chain-layer inspection is not implemented for ${rpc.family === "unknown" ? "unidentified" : rpc.family} endpoints.`,
        };

  const headers = analyzeHeaders(rpc.headers);
  const standards = evaluateStandards(tls, cert);
  const assessment = assessRpc({ tlsScan: tls, rpc, chainLayer, headers, cert, standards });

  return {
    ok: true,
    target: rpcTarget(host, port, path),
    url: redactRpcUrl(url),
    scannedAt: new Date().toISOString(),
    rpc,
    chainLayer,
    tls,
    headers,
    cert,
    standards,
    assessment,
  };
}
