import { NextResponse } from "next/server";
import { getQsafeCached } from "@/lib/qsafe-cache";
import type { QsafeChain, QsafeTier } from "@/lib/qsafe";

export const maxDuration = 30;

const TIERS: QsafeTier[] = ["quantum-ready", "hardening", "at-risk", "critical"];

function isTier(value: string): value is QsafeTier {
  return TIERS.includes(value as QsafeTier);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chainId = searchParams.get("chain")?.trim().toLowerCase();
  const tier = searchParams.get("tier")?.trim().toLowerCase();
  const search = searchParams.get("search")?.trim().toLowerCase();

  const data = await getQsafeCached();
  let chains = data.chains;

  if (chainId) {
    const match = chains.find((c) => c.id === chainId);
    if (!match) {
      return NextResponse.json({ ok: false, error: "Chain not found." }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      chains: [match],
      meta: { total: 1, count: 1, fetchedAt: data.fetchedAt },
    });
  }

  if (tier) {
    if (!isTier(tier)) {
      return NextResponse.json({ ok: false, error: "Invalid tier." }, { status: 400 });
    }
    chains = chains.filter((c) => c.tier === tier);
  }

  if (search) {
    chains = chains.filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        c.symbol.toLowerCase().includes(search) ||
        c.signature.toLowerCase().includes(search) ||
        c.proofSystem.toLowerCase().includes(search)
    );
  }

  return NextResponse.json({
    ok: true,
    chains,
    meta: { total: data.chains.length, count: chains.length, fetchedAt: data.fetchedAt },
  });
}
