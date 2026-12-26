import { describe, it, expect } from "vitest";
import { buildChainXShareUrl, buildGlobalXShareUrl } from "@/lib/qsafe-share";
import type { QsafeChain } from "@/lib/qsafe";

const chain: QsafeChain = {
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
};

describe("buildChainXShareUrl", () => {
  it("returns an X intent URL", () => {
    const url = buildChainXShareUrl(chain, "https://pq.openscan.ai/blockchains");
    expect(url).toMatch(/^https:\/\/x\.com\/intent\/tweet\?/);
  });

  it("includes the chain name, rank, score, tier, and risk", () => {
    const url = buildChainXShareUrl(chain, "https://pq.openscan.ai/blockchains");
    const params = new URLSearchParams(url.split("?")[1]);
    const text = params.get("text") ?? "";
    expect(text).toContain("StarkNet (STRK)");
    expect(text).toContain("#1");
    expect(text).toContain("PQ Score 94");
    expect(text).toContain("quantum ready");
    expect(text).toContain("Low");
  });

  it("sets the url param to the provided site URL", () => {
    const url = buildChainXShareUrl(chain, "https://pq.openscan.ai/blockchains");
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("url")).toBe("https://pq.openscan.ai/blockchains");
  });
});

const chains: QsafeChain[] = [
  { ...chain, id: "starknet", name: "StarkNet", symbol: "STRK", rank: 1, pqScore: 94 },
  { ...chain, id: "qrl", name: "QRL", symbol: "QRL", rank: 2, pqScore: 91 },
  { ...chain, id: "near", name: "NEAR", symbol: "NEAR", rank: 3, pqScore: 88 },
  { ...chain, id: "bitcoin", name: "Bitcoin", symbol: "BTC", rank: 10, pqScore: 28 },
];

describe("buildGlobalXShareUrl", () => {
  it("returns an X intent URL for each canned message", () => {
    for (const id of ["top3", "hot-take", "thread-starter"] as const) {
      const url = buildGlobalXShareUrl(id, chains, "https://pq.openscan.ai/blockchains");
      expect(url).toMatch(/^https:\/\/x\.com\/intent\/tweet\?/);
    }
  });

  it("includes the top 3 chains by rank", () => {
    const url = buildGlobalXShareUrl("top3", chains, "https://pq.openscan.ai/blockchains");
    const params = new URLSearchParams(url.split("?")[1]);
    const text = params.get("text") ?? "";
    expect(text).toContain("StarkNet (STRK)");
    expect(text).toContain("QRL (QRL)");
    expect(text).toContain("NEAR (NEAR)");
    expect(text).not.toContain("Bitcoin");
  });

  it("includes the site URL", () => {
    const url = buildGlobalXShareUrl("hot-take", chains, "https://pq.openscan.ai/blockchains");
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("url")).toBe("https://pq.openscan.ai/blockchains");
  });
});
