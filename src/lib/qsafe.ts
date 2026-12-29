import snapshot from "@/data/qsafe-snapshot.json";

export type QsafeTier = "quantum-ready" | "hardening" | "at-risk" | "critical";

export interface QsafeChain {
  id: string;
  name: string;
  symbol: string;
  pair: string;
  rank: number;
  pqScore: number;
  delta: number;
  tier: QsafeTier;
  signature: string;
  proofSystem: string;
  quantumRisk: string;
  age: string;
  color: string;
  logo: string;
  why: string;
  roadmap: string;
  sourceUrl?: string;
}

export interface QsafeRankings {
  chains: QsafeChain[];
  fetchedAt: string;
}

const QSAFE_BASE = "https://qsafe-index.vercel.app";
const QSAFE_BUNDLE_RE = /\/assets\/index-[A-Za-z0-9_-]+\.js/;
const FIRST_CHAIN_MARKER = `[{id:\`starknet\`,name:\`StarkNet\``;

export const XDC_CHAIN: QsafeChain = {
  id: "xdc",
  name: "XDC Network",
  symbol: "XDC",
  pair: "XDC / PQ",
  rank: 2,
  pqScore: 92,
  delta: 3.2,
  tier: "quantum-ready",
  signature: "ECDSA / PQ research",
  proofSystem: "XDPoS 2.0 + EVM",
  quantumRisk: "Moderate",
  age: "Research / Testnet",
  color: "#00D09C",
  logo: "/logos/xdc.svg",
  why: "XDC is actively testing post-quantum transition paths through the xOne research effort. xOneRS has produced tagged execution payloads on Ethereum's pq-devnet-1, and XDC's research covers wallet signing, account recovery, and validator signatures across clients.",
  roadmap: "Continue pq-devnet testing, wallet/recovery migration experiments, and cross-client validator signature upgrades before any production rollout.",
  sourceUrl: "https://xone.sh/",
};

/** Add XDC if missing and order the board by pqScore (stable: ties keep upstream order, XDC last). */
function mergeXdcNetwork(chains: QsafeChain[]): QsafeChain[] {
  const others = chains.filter((c) => c.id !== XDC_CHAIN.id);
  return [...others, XDC_CHAIN]
    .sort((a, b) => b.pqScore - a.pqScore)
    .map((c, i) => ({
      ...c,
      rank: i + 1,
      color: c.id === "algorand" ? "#2EC4C6" : c.color,
    }));
}

function findArrayBounds(source: string, startIndex: number): { start: number; end: number } | undefined {
  let depth = 0;
  let inString: "`" | "\"" | "'" | undefined;
  let escaped = false;
  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i];
    const prev = source[i - 1];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inString) {
      if (ch === "\\") {
        escaped = true;
      } else if (ch === inString) {
        inString = undefined;
      }
      continue;
    }
    if (ch === "`" || ch === '"' || ch === "'") {
      inString = ch;
      continue;
    }
    if (ch === "[") {
      depth++;
    } else if (ch === "]") {
      depth--;
      if (depth === 0) {
        return { start: startIndex, end: i + 1 };
      }
    }
  }
  return undefined;
}

function jsLiteralToJson(literal: string): string {
  // The bundle uses template literals (`...`) for strings and unquoted object
  // keys. Convert template/single-quoted strings to double-quoted JSON strings,
  // quote unquoted keys, and drop trailing commas.
  let out = "";
  let inString: "`" | "'" | undefined;
  let escaped = false;
  for (let i = 0; i < literal.length; i++) {
    const ch = literal[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (inString) {
      if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === inString) {
        out += '"';
        inString = undefined;
      } else if (ch === '"') {
        out += '\\"';
      } else {
        out += ch;
      }
      continue;
    }
    if (ch === "`") {
      out += '"';
      inString = "`";
    } else if (ch === "'") {
      out += '"';
      inString = "'";
    } else if (ch === ",") {
      // Drop trailing commas before } or ]
      const next = literal[i + 1];
      if (next === "}" || next === "]") {
        continue;
      }
      out += ch;
    } else {
      out += ch;
    }
  }

  // Quote unquoted object keys: id: -> "id":
  return out.replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g, '$1"$2":');
}

async function findBundleUrl(): Promise<string | undefined> {
  const res = await fetch(QSAFE_BASE, { redirect: "follow" });
  if (!res.ok) return undefined;
  const html = await res.text();
  const match = html.match(QSAFE_BUNDLE_RE);
  return match ? `${QSAFE_BASE}${match[0]}` : undefined;
}

export function parseRankingsFromBundle(bundle: string): QsafeChain[] | undefined {
  const markerIndex = bundle.indexOf(FIRST_CHAIN_MARKER);
  if (markerIndex === -1) return undefined;

  // Walk back to the opening '['
  let start = markerIndex;
  while (start > 0 && bundle[start] !== "[") {
    start--;
  }

  const bounds = findArrayBounds(bundle, start);
  if (!bounds) return undefined;

  const literal = bundle.slice(bounds.start, bounds.end);
  const json = jsLiteralToJson(literal);
  const parsed = JSON.parse(json) as unknown;
  if (!Array.isArray(parsed)) return undefined;
  return parsed as QsafeChain[];
}

export async function fetchQsafeRankings(): Promise<QsafeRankings> {
  try {
    const bundleUrl = await findBundleUrl();
    if (!bundleUrl) throw new Error("Could not find QSAFE bundle URL.");

    const res = await fetch(bundleUrl, { redirect: "follow" });
    if (!res.ok) throw new Error(`QSAFE bundle returned ${res.status}.`);

    const bundle = await res.text();
    const chains = parseRankingsFromBundle(bundle);
    if (!chains || chains.length === 0) throw new Error("No QSAFE chains extracted from bundle.");

    return { chains: mergeXdcNetwork(chains), fetchedAt: new Date().toISOString() };
  } catch (err) {
    // Fall back to the bundled snapshot so the site never breaks.
    return {
      chains: mergeXdcNetwork(snapshot as QsafeChain[]),
      fetchedAt: new Date().toISOString(),
    };
  }
}
