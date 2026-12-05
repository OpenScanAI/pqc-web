import { describe, it, expect, vi, beforeEach } from "vitest";
import type { QsafeChain } from "@/lib/qsafe";

const chains: QsafeChain[] = [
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

beforeEach(() => {
  vi.resetModules();
});

async function getRoute() {
  vi.doMock("@/lib/qsafe-cache", () => ({
    getQsafeCached: vi.fn(async () => ({ chains, fetchedAt: "2026-12-05T00:00:00.000Z" })),
  }));
  return import("@/app/api/qsafe/route");
}

async function get(url: string) {
  const { GET } = await getRoute();
  return GET(new Request(url));
}

describe("GET /api/qsafe", () => {
  it("returns all chains with metadata", async () => {
    const res = await get("http://localhost/api/qsafe");
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.chains).toHaveLength(2);
    expect(data.meta.total).toBe(2);
    expect(data.meta.fetchedAt).toBe("2026-12-05T00:00:00.000Z");
  });

  it("filters by chain id", async () => {
    const res = await get("http://localhost/api/qsafe?chain=starknet");
    const data = await res.json();
    expect(data.chains).toHaveLength(1);
    expect(data.chains[0].id).toBe("starknet");
  });

  it("returns 404 for unknown chain", async () => {
    const res = await get("http://localhost/api/qsafe?chain=unknown");
    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.ok).toBe(false);
  });

  it("filters by tier", async () => {
    const res = await get("http://localhost/api/qsafe?tier=quantum-ready");
    const data = await res.json();
    expect(data.chains).toHaveLength(1);
    expect(data.chains[0].id).toBe("starknet");
  });

  it("returns 400 for invalid tier", async () => {
    const res = await get("http://localhost/api/qsafe?tier=banana");
    expect(res.status).toBe(400);
  });

  it("searches by name, symbol, signature or proof system", async () => {
    const res = await get("http://localhost/api/qsafe?search=ECDSA");
    const data = await res.json();
    expect(data.chains).toHaveLength(1);
    expect(data.chains[0].id).toBe("bitcoin");
  });
});
