// Chain-layer signature inspection for EVM endpoints.
// Samples recent blocks and classifies the signature structure of the
// transactions they contain. Classical secp256k1 detection is solid —
// a post-quantum signature (kilobytes) cannot fit into 32-byte r/s
// fields — but absence of PQ in a sample is reported as "not observed",
// never as proof that a chain is classical everywhere.
import { rpcPost, toRpcError, describeRpcError, type JsonRpcReply, type RpcMethodError } from "./rpc-detect";
import type { Pinned } from "./scan";

const BLOCK_WINDOW = 24;
const TX_SAMPLE_CAP = 10;
const MAX_WINDOWS = 3;
const MAX_SAMPLE_BLOCKS = 3;

export type SignatureScheme = "secp256k1-ecdsa" | "unusual";

export interface TxSignatureFinding {
  hash: string;
  scheme: SignatureScheme;
  detail: string;
}

export type ChainLayerVerdict = "classical" | "unusual" | "not-observable" | "not-measured";

export interface ChainLayerResult {
  verdict: ChainLayerVerdict;
  /** Sampled transactions with their classification. */
  findings: TxSignatureFinding[];
  /** How many transactions were inspected across how many blocks. */
  sampleTxs: number;
  sampleBlocks: number;
  /** Distinct signer addresses seen in the sample. */
  signers: string[];
  /** Latest block number and its timestamp (unix seconds). */
  latestBlock?: number;
  latestBlockAgeSec?: number;
  /** Average seconds between the two most recent sampled blocks. */
  blockCadenceSec?: number;
  evidence: string[];
  caveat?: string;
  /** JSON-RPC errors hit while sampling (rate limit, auth, upstream failure). */
  rpcErrors?: RpcMethodError[];
}

interface EvmTx {
  hash?: string;
  type?: string;
  from?: string;
  v?: string;
  yParity?: string;
  r?: string;
  s?: string;
}

interface EvmBlock {
  number?: string;
  timestamp?: string;
  transactions?: EvmTx[];
}

function hexToInt(hex: unknown): number | undefined {
  if (typeof hex !== "string" || !hex.startsWith("0x")) return undefined;
  const n = parseInt(hex, 16);
  return Number.isNaN(n) ? undefined : n;
}

function byteLen(hex: string | undefined): number | undefined {
  if (typeof hex !== "string" || !hex.startsWith("0x")) return undefined;
  return (hex.length - 2) / 2;
}

/**
 * Classify one transaction's signature. Pure function — unit-tested.
 * Legacy EIP-155: v = chainId*2 + 35|36. Typed txs (EIP-2930/1559/4844/
 * 7702) carry yParity instead. Both forms use secp256k1 with ~32-byte
 * r/s. Anything else is flagged unusual for manual review.
 */
export function classifyTxSignature(tx: EvmTx, chainId?: number): TxSignatureFinding {
  const hash = String(tx.hash ?? "");
  const rLen = byteLen(tx.r);
  const sLen = byteLen(tx.s);

  if (rLen === undefined || sLen === undefined) {
    return { hash, scheme: "unusual", detail: "transaction carries no r/s signature fields" };
  }
  if (rLen > 33 || sLen > 33) {
    return {
      hash,
      scheme: "unusual",
      detail: `oversized signature fields (r=${rLen}B, s=${sLen}B) — not standard secp256k1; needs manual review`,
    };
  }

  const v = hexToInt(tx.v);
  const type = hexToInt(tx.type) ?? 0;
  if (type === 0 && v !== undefined && chainId !== undefined) {
    const parity = v - (chainId * 2 + 35);
    if (parity === 0 || parity === 1) {
      return {
        hash,
        scheme: "secp256k1-ecdsa",
        detail: `legacy EIP-155 signature (v matches chainId ${chainId}*2+35+${parity}), secp256k1 r/s (${rLen}/${sLen} bytes)`,
      };
    }
    if (v === 27 || v === 28) {
      return { hash, scheme: "secp256k1-ecdsa", detail: `pre-EIP-155 legacy signature (v=${v}), secp256k1 r/s` };
    }
    return { hash, scheme: "unusual", detail: `v=${v} fits neither EIP-155 (chain ${chainId}) nor pre-EIP-155` };
  }
  if (type >= 1 && type <= 4) {
    return {
      hash,
      scheme: "secp256k1-ecdsa",
      detail: `typed transaction (0x${type.toString(16)}) with secp256k1 r/s (${rLen}/${sLen} bytes)`,
    };
  }
  return { hash, scheme: "unusual", detail: `unrecognized type 0x${type.toString(16)} signature layout` };
}

/** Result of one call; errors are collected into `errors` instead of being dropped. */
async function rpcCall<T>(
  pin: Pinned,
  port: number,
  path: string,
  method: string,
  params: unknown[],
  errors: RpcMethodError[]
): Promise<T | null> {
  const res = await rpcPost(pin, port, path, { jsonrpc: "2.0", id: 1, method, params });
  try {
    const parsed = JSON.parse(res.body) as JsonRpcReply;
    const err = toRpcError(method, parsed);
    if (err) errors.push(err);
    return (parsed.result as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function inspectChainLayer(
  pin: Pinned,
  port: number,
  path: string,
  chainId?: number
): Promise<ChainLayerResult> {
  const errors: RpcMethodError[] = [];
  const empty = (caveat: string): ChainLayerResult => ({
    verdict: "not-measured",
    findings: [],
    sampleTxs: 0,
    sampleBlocks: 0,
    signers: [],
    evidence: [],
    caveat: errors.length ? `${caveat} ${[...new Set(errors.map(describeRpcError))].join("; ")}.` : caveat,
    rpcErrors: errors,
  });

  const latestHex = await rpcCall<string>(pin, port, path, "eth_blockNumber", [], errors);
  const latest = hexToInt(latestHex);
  if (latest === undefined) return empty("Node did not report a block number.");

  // One batch of transaction counts per window. Widen backwards while the
  // window is empty (quiet chains, testnets) up to MAX_WINDOWS.
  const countWindow = async (top: number): Promise<Map<number, number> | null> => {
    const payload = Array.from({ length: BLOCK_WINDOW }, (_, i) => ({
      jsonrpc: "2.0",
      id: i + 1,
      method: "eth_getBlockTransactionCountByNumber",
      params: [`0x${(top - i).toString(16)}`],
    }));
    const res = await rpcPost(pin, port, path, payload);
    let counts: Array<{ id?: number; result?: string; error?: JsonRpcReply["error"] }> = [];
    try {
      const parsed = JSON.parse(res.body) as unknown;
      if (Array.isArray(parsed)) counts = parsed;
      else {
        const e = toRpcError("eth_getBlockTransactionCountByNumber", parsed as JsonRpcReply);
        if (e) errors.push(e);
      }
    } catch {
      // fall through
    }
    const batchErr = counts.find((c) => c.error);
    if (batchErr) {
      const e = toRpcError("eth_getBlockTransactionCountByNumber", batchErr);
      if (e) errors.push(e);
    }
    if (counts.length === 0) return null;
    const m = new Map<number, number>();
    for (const c of counts) if (typeof c.id === "number") m.set(top - (c.id - 1), hexToInt(c.result) ?? 0);
    return m;
  };

  let withTx: Array<[number, number]> = [];
  let windows = 0;
  for (let w = 0; w < MAX_WINDOWS && withTx.length === 0; w++) {
    const m = await countWindow(latest - w * BLOCK_WINDOW);
    if (!m) {
      if (w === 0) return empty("Block transaction counts could not be read.");
      break;
    }
    windows++;
    withTx = [...m.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  }
  const scanned = windows * BLOCK_WINDOW;

  // Block timestamps for liveness/cadence: fetch the newest block and the
  // fullest block (they may be the same).
  const fullest = withTx[0];
  const sampleNums = withTx.slice(0, MAX_SAMPLE_BLOCKS).map(([n]) => n);
  const blocksToFetch = new Set<number>([latest, latest - 1, ...sampleNums]);
  const blocks: EvmBlock[] = [];
  for (const n of blocksToFetch) {
    const b = await rpcCall<EvmBlock>(pin, port, path, "eth_getBlockByNumber", [`0x${n.toString(16)}`, true], errors);
    if (b?.number) blocks.push(b);
  }

  const tsOf = (b: EvmBlock | undefined) => (b ? hexToInt(b.timestamp) : undefined);
  const newest = blocks.find((b) => hexToInt(b.number) === latest);
  const prev = blocks.find((b) => hexToInt(b.number) === latest - 1);
  const latestTs = tsOf(newest);
  const latestBlockAgeSec = latestTs !== undefined ? Math.max(0, Math.floor(Date.now() / 1000) - latestTs) : undefined;
  const blockCadenceSec =
    latestTs !== undefined && tsOf(prev) !== undefined ? latestTs - (tsOf(prev) as number) : undefined;

  if (!fullest) {
    return {
      verdict: "not-observable",
      findings: [],
      sampleTxs: 0,
      sampleBlocks: scanned,
      signers: [],
      latestBlock: latest,
      latestBlockAgeSec,
      blockCadenceSec,
      rpcErrors: errors,
      evidence: [`The last ${scanned} blocks contained no transactions to inspect.`],
      caveat: "No transactions in the sampled window; the signature scheme cannot be observed from empty blocks.",
    };
  }

  // Sample up to TX_SAMPLE_CAP transactions spread over the fullest blocks.
  const txs: EvmTx[] = [];
  let sampledBlocks = 0;
  for (const n of sampleNums) {
    const blk = blocks.find((b) => hexToInt(b.number) === n);
    const room = TX_SAMPLE_CAP - txs.length;
    if (!blk || room <= 0) continue;
    const take = Math.ceil(room / (sampleNums.length - sampledBlocks));
    txs.push(...(blk.transactions ?? []).slice(0, take));
    sampledBlocks++;
  }
  const findings = txs.map((tx) => classifyTxSignature(tx, chainId));
  if (txs.length === 0) return empty("Sampled blocks could not be fetched.");
  const signers = [...new Set(txs.map((t) => t.from?.toLowerCase()).filter((x): x is string => Boolean(x)))];

  const unusual = findings.filter((f) => f.scheme === "unusual");
  const verdict: ChainLayerVerdict = unusual.length > 0 ? "unusual" : "classical";

  const evidence: string[] = [];
  if (verdict === "classical") {
    evidence.push(
      `All ${findings.length} sampled transaction(s), taken from ${sampledBlocks} block(s) of the last ${scanned}, have the structure of secp256k1 ECDSA signatures (type, v and 32-byte r/s).`
    );
    const eip155 = findings.find((f) => f.detail.includes("EIP-155"));
    if (eip155) evidence.push(`Encoding consistent with secp256k1: ${eip155.detail}. The signer was not recovered (no ecrecover), so this is a structural check, not a signature verification.`);
  } else {
    evidence.push(
      `${unusual.length} of ${findings.length} sampled transaction(s) have a non-standard signature structure and need manual review.`
    );
  }

  return {
    verdict,
    findings,
    sampleTxs: findings.length,
    sampleBlocks: sampledBlocks,
    signers,
    latestBlock: latest,
    latestBlockAgeSec,
    blockCadenceSec,
    evidence,
    rpcErrors: errors,
    caveat:
      "Sampling is not exhaustive: post-quantum signing could live in specific contracts, precompiles, or consensus data outside the sampled transactions.",
  };
}
