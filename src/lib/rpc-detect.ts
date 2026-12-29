// Blockchain RPC endpoint detection via JSON-RPC.
// Identifies the protocol family (EVM / Solana / Substrate), the network,
// the node client and its liveness. All requests are pinned to the address
// that passed the SSRF check, like the TLS probes in scan.ts.
import https from "node:https";
import ipaddr from "./ip";
import type { Pinned } from "./scan";

const RPC_TIMEOUT_MS = 8000;
const MAX_BODY = 256 * 1024;
// Cloudflare-fronted endpoints 403 undici's default user-agent.
const USER_AGENT = "pqcscanx/1.0 (+https://pq.openscan.ai)";

export type RpcFamily = "evm" | "solana" | "substrate";

export interface RpcIdentity {
  family: RpcFamily | "unknown";
  /** EVM chain id (decimal), when the family is evm. */
  chainId?: number;
  /** Human network label: built-in map name, substrate chain, or family name. */
  network?: string;
  clientVersion?: string;
  /** Latest block/slot height reported by the node. */
  blockHeight?: number;
  /** Round-trip time of the fastest successful call. */
  latencyMs?: number;
  /** True when the endpoint answered but demanded authentication. */
  requiresAuth?: boolean;
  /** The JSON-RPC methods that produced answers, with their raw values. */
  evidence: Array<{ method: string; value: string }>;
  /** Headers captured from the JSON-RPC POST response. */
  headers: Headers;
  notes: string[];
  /** JSON-RPC errors returned per method (rate limit, auth, upstream failure...). */
  rpcErrors?: RpcMethodError[];
}

export interface RpcMethodError {
  method: string;
  code?: number;
  message: string;
  /** True for -32601 (method not found): the node is healthy, it just lacks the method. */
  unsupported: boolean;
}

export interface JsonRpcReply {
  id?: number;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
}

/** Normalise a reply's `error` into a finding; undefined when the reply has none. */
export function toRpcError(method: string, reply: JsonRpcReply | undefined): RpcMethodError | undefined {
  const e = reply?.error;
  if (!e || typeof e !== "object") return undefined;
  const data = typeof e.data === "string" ? e.data : "";
  const message = [e.message, data].filter(Boolean).join(" — ").slice(0, 200) || "unknown error";
  return { method, code: e.code, message, unsupported: e.code === -32601 };
}

export function describeRpcError(e: RpcMethodError): string {
  return e.unsupported
    ? `${e.method} is not supported by this node (${e.code}: ${e.message})`
    : `degraded: ${e.method} returned ${e.code ?? "an error"} (${e.message})`;
}

export function rpcPost(
  pin: Pinned,
  port: number,
  path: string,
  payload: unknown
): Promise<{ status: number; headers: Headers; body: string }> {
  return new Promise((resolve, reject) => {
    if (ipaddr.isPrivate(pin.addr)) {
      reject(new Error("refused: private address"));
      return;
    }
    const req = https.request(
      {
        host: pin.addr,
        servername: pin.host,
        port,
        method: "POST",
        path,
        headers: {
          host: port === 443 ? pin.host : `${pin.host}:${port}`,
          "content-type": "application/json",
          "user-agent": USER_AGENT,
          accept: "application/json",
        },
        rejectUnauthorized: false,
        timeout: RPC_TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_BODY) {
            res.destroy();
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => {
          const headers = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : String(v));
          }
          resolve({ status: res.statusCode ?? 0, headers, body: Buffer.concat(chunks).toString("utf8") });
        });
        res.on("error", reject);
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end(JSON.stringify(payload));
  });
}

const EVM_METHODS = ["web3_clientVersion", "eth_chainId", "eth_blockNumber"] as const;
const SOLANA_METHODS = ["getVersion", "getHealth"] as const;
const SUBSTRATE_METHODS = ["system_chain", "system_name", "system_version"] as const;

function batchPayload(methods: readonly string[]) {
  return methods.map((m, i) => ({ jsonrpc: "2.0", id: i + 1, method: m, params: [] }));
}

function parseBatch(body: string, count: number): JsonRpcReply[] | null {
  try {
    const parsed = JSON.parse(body) as unknown;
    if (Array.isArray(parsed)) return parsed as JsonRpcReply[];
    // Some endpoints reject batches but answer a single call object.
    if (count === 1 && parsed && typeof parsed === "object") return [parsed as JsonRpcReply];
    return null;
  } catch {
    return null;
  }
}

async function callMethods(
  pin: Pinned,
  port: number,
  path: string,
  methods: readonly string[]
): Promise<{ replies: JsonRpcReply[] | null; status: number; headers: Headers; latencyMs: number }> {
  const started = Date.now();
  const first = await rpcPost(pin, port, path, batchPayload(methods));
  let replies = parseBatch(first.body, methods.length);
  if (!replies && methods.length > 1) {
    // Endpoint does not support batches: fall back to individual calls.
    replies = [];
    for (const m of methods) {
      const single = await rpcPost(pin, port, path, { jsonrpc: "2.0", id: 1, method: m, params: [] });
      const parsed = parseBatch(single.body, 1);
      if (parsed?.[0]) replies.push(parsed[0]);
    }
  }
  return { replies, status: first.status, headers: first.headers, latencyMs: Date.now() - started };
}

function answers(replies: JsonRpcReply[] | null, methods: readonly string[]): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (!replies) return out;
  replies.forEach((r, i) => {
    if (r && r.result !== undefined && r.result !== null) out.set(methods[i] ?? methods[(r.id ?? 1) - 1], r.result);
  });
  // Re-map by id when the endpoint honored the batch ids.
  if (replies) {
    for (const r of replies) {
      if (r?.id && r.result !== undefined && r.result !== null && methods[r.id - 1]) {
        out.set(methods[r.id - 1], r.result);
      }
    }
  }
  return out;
}

function errorsOf(replies: JsonRpcReply[] | null, methods: readonly string[]): RpcMethodError[] {
  const out: RpcMethodError[] = [];
  replies?.forEach((r, i) => {
    const m = (r?.id && methods[r.id - 1]) || methods[i];
    const e = m ? toRpcError(m, r) : undefined;
    if (e) out.push(e);
  });
  return out;
}

/** Well-known EVM chain ids. The full registry is huge; unknown ids are
 * reported numerically and the verify harness cross-checks the registry. */
export const EVM_CHAINS: Record<number, string> = {
  1: "Ethereum Mainnet",
  10: "OP Mainnet",
  25: "Cronos Mainnet",
  50: "XDC Network",
  51: "XDC Apothem Network",
  56: "BNB Smart Chain",
  100: "Gnosis",
  137: "Polygon Mainnet",
  250: "Fantom Opera",
  324: "zkSync Era",
  1101: "Polygon zkEVM",
  5000: "Mantle",
  8453: "Base",
  42161: "Arbitrum One",
  43114: "Avalanche C-Chain",
  59144: "Linea",
  534352: "Scroll",
  7777777: "Zora",
};

export function evmChainLabel(chainId: number): string {
  return EVM_CHAINS[chainId] ?? `EVM chain ${chainId}`;
}

export async function detectRpc(pin: Pinned, port: number, path: string): Promise<RpcIdentity> {
  const evidence: Array<{ method: string; value: string }> = [];
  const notes: string[] = [];
  let headers = new Headers();
  let latencyMs: number | undefined;

  const families: Array<{ family: RpcFamily; methods: readonly string[] }> = [
    { family: "evm", methods: EVM_METHODS },
    { family: "solana", methods: SOLANA_METHODS },
    { family: "substrate", methods: SUBSTRATE_METHODS },
  ];

  let lastStatus = 0;
  const rpcErrors: RpcMethodError[] = [];
  for (const { family, methods } of families) {
    let call;
    try {
      call = await callMethods(pin, port, path, methods);
    } catch (err) {
      notes.push(`${family} probe failed: ${err instanceof Error ? err.message : String(err)}`);
      continue;
    }
    headers = call.headers;
    lastStatus = call.status;
    if (call.status === 401 || call.status === 403) {
      const wwwAuth = call.headers.get("www-authenticate");
      if (wwwAuth) {
        return {
          family: "unknown",
          requiresAuth: true,
          evidence,
          headers,
          notes: [`Endpoint demands authentication (${wwwAuth}). RPC methods were not probed.`],
        };
      }
      if (call.status === 403) {
        notes.push(
          "Endpoint refused the JSON-RPC POST (HTTP 403). It may challenge bots, block datacenter IPs, or require an API key in the URL."
        );
        continue;
      }
    }
    const got = answers(call.replies, methods);
    const errs = errorsOf(call.replies, methods);
    if (got.size === 0) {
      rpcErrors.push(...errs);
      continue;
    }
    rpcErrors.push(...errs);
    latencyMs = latencyMs ?? call.latencyMs;
    for (const [m, v] of got) evidence.push({ method: m, value: typeof v === "string" ? v : JSON.stringify(v) });

    if (family === "evm") {
      const chainHex = got.get("eth_chainId");
      const chainId = typeof chainHex === "string" && chainHex.startsWith("0x") ? parseInt(chainHex, 16) : undefined;
      const blockHex = got.get("eth_blockNumber");
      return {
        family,
        chainId,
        network: chainId !== undefined ? evmChainLabel(chainId) : "EVM network (chain id unknown)",
        clientVersion: typeof got.get("web3_clientVersion") === "string" ? String(got.get("web3_clientVersion")) : undefined,
        blockHeight: typeof blockHex === "string" && blockHex.startsWith("0x") ? parseInt(blockHex, 16) : undefined,
        latencyMs,
        evidence,
        headers,
        notes,
        rpcErrors,
      };
    }
    if (family === "solana") {
      const ver = got.get("getVersion");
      const core = ver && typeof ver === "object" ? (ver as Record<string, unknown>)["solana-core"] : undefined;
      return {
        family,
        network: "Solana",
        clientVersion: core ? `solana-core ${String(core)}` : undefined,
        latencyMs,
        evidence,
        headers,
        notes,
        rpcErrors,
      };
    }
    // substrate
    const chain = got.get("system_chain");
    return {
      family,
      network: typeof chain === "string" ? chain : "Substrate network",
      clientVersion: [got.get("system_name"), got.get("system_version")]
        .filter((x): x is string => typeof x === "string")
        .join(" ") || undefined,
      latencyMs,
      evidence,
      headers,
      notes,
      rpcErrors,
    };
  }

  if (lastStatus) notes.push(`No JSON-RPC family answered (last HTTP status ${lastStatus}).`);
  return { family: "unknown", evidence, headers, notes: [...new Set(notes)], rpcErrors };
}
