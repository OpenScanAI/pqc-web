import { describe, it, expect, vi } from "vitest";
import { fetchQsafeRankings, parseRankingsFromBundle, type QsafeChain } from "@/lib/qsafe";

const sampleChains: QsafeChain[] = [
  {
    id: "starknet",
    name: "StarkNet",
    symbol: "STRK",
    pair: "STRK / PQ",
    rank: 1,
    pqScore: 94,
    delta: 2.4,
    tier: "quantum-ready",
    signature: "STARK / hash-based",
    proofSystem: "STARKs (hash + FRI)",
    quantumRisk: "Low",
    age: "Live",
    color: "#ec796b",
    logo: "/logos/starknet.png",
    why: "Hash-based proofs.",
    roadmap: "Production STARKs.",
  },
  {
    id: "bitcoin",
    name: "Bitcoin",
    symbol: "BTC",
    pair: "BTC / PQ",
    rank: 10,
    pqScore: 28,
    delta: -5.4,
    tier: "critical",
    signature: "ECDSA / Schnorr",
    proofSystem: "Nakamoto consensus",
    quantumRisk: "Critical",
    age: "Classical",
    color: "#f7931a",
    logo: "/logos/bitcoin.png",
    why: "Reused keys.",
    roadmap: "Community debate.",
  },
];

function toBundleValue(value: unknown): string {
  if (typeof value === "string") return `\`${value.replace(/`/g, "\\`")}\``;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return `[${value.map(toBundleValue).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).map(([k, v]) => `${k}:${toBundleValue(v)}`);
    return `{${entries.join(",")}}`;
  }
  return String(value);
}

function makeBundle(chains: QsafeChain[]): string {
  const literal = `[${chains.map((c) => toBundleValue(c)).join(",")}]`;
  return `<html><script>var e=${literal},t=[];function x(){}</script></html>`;
}

describe("parseRankingsFromBundle", () => {
  it("parses a bundle fixture with two chains", () => {
    const bundle = makeBundle(sampleChains);
    const chains = parseRankingsFromBundle(bundle);
    expect(chains).toHaveLength(2);
    expect(chains?.[0].id).toBe("starknet");
    expect(chains?.[1].id).toBe("bitcoin");
  });
});

describe("fetchQsafeRankings", () => {
  it("extracts rankings from the QSAFE JS bundle", async () => {
    const bundle = makeBundle(sampleChains);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url === "https://qsafe-index.vercel.app" || url === "https://qsafe-index.vercel.app/") {
        return new Response('<script type="module" crossorigin src="/assets/index-test.js"></script>');
      }
      return new Response(bundle, { headers: { "content-type": "application/javascript" } });
    }));

    const result = await fetchQsafeRankings();
    expect(result.chains).toHaveLength(3);
    expect(result.chains[0].id).toBe("starknet");
    expect(result.chains[1].id).toBe("xdc");
    expect(result.chains[2].id).toBe("bitcoin");
    expect(result.chains[1].rank).toBe(2);
    expect(result.fetchedAt).toBeDefined();

    vi.unstubAllGlobals();
  });

  it("falls back to the bundled snapshot on parse failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not valid html", { status: 200 })));

    const result = await fetchQsafeRankings();
    expect(result.chains.length).toBeGreaterThan(0);
    expect(result.chains.some((c) => c.id === "starknet")).toBe(true);
    expect(result.chains.some((c) => c.id === "xdc")).toBe(true);

    vi.unstubAllGlobals();
  });

  it("falls back to the bundled snapshot when QSAFE is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 500 })));

    const result = await fetchQsafeRankings();
    expect(result.chains.length).toBeGreaterThan(0);
    expect(result.chains.some((c) => c.id === "xdc")).toBe(true);

    vi.unstubAllGlobals();
  });

  it("keeps the board ordered by pqScore with sequential ranks", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 500 })));
    const { chains } = await fetchQsafeRankings();
    chains.forEach((c, i) => {
      expect(c.rank).toBe(i + 1);
      if (i > 0) expect(chains[i - 1].pqScore).toBeGreaterThanOrEqual(c.pqScore);
    });
    vi.unstubAllGlobals();
  });

  it("does not rate XDC quantum-ready: it signs with ECDSA and has no production PQ", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 500 })));
    const { chains } = await fetchQsafeRankings();
    const xdc = chains.find((c) => c.id === "xdc")!;
    expect(xdc.tier).toBe("at-risk");
    const hash = chains.find((c) => c.id === "qrl")!;
    expect(xdc.pqScore).toBeLessThan(hash.pqScore);
    vi.unstubAllGlobals();
  });
});
