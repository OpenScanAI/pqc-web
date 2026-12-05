"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { QsafeChain } from "@/lib/qsafe";
import domainMap from "@/data/qsafe-domain-map.json";

interface QsafeResponse {
  ok: boolean;
  chains: QsafeChain[];
  meta?: { fetchedAt: string };
  error?: string;
}

const TIER_STYLE: Record<QsafeChain["tier"], { bg: string; text: string; label: string }> = {
  "quantum-ready": { bg: "bg-emerald-400/10", text: "text-emerald-300", label: "Quantum-ready" },
  hardening: { bg: "bg-amber-400/10", text: "text-amber-300", label: "Hardening" },
  "at-risk": { bg: "bg-red-400/10", text: "text-red-300", label: "At risk" },
  critical: { bg: "bg-red-500/20", text: "text-red-400", label: "Critical" },
};

export default function QsafeScorecard({ target }: { target: string }) {
  const [data, setData] = useState<QsafeResponse | null | undefined>(undefined);

  const chainId = findChainId(target);

  useEffect(() => {
    if (!chainId) return;
    let cancelled = false;
    fetch(`/api/qsafe?chain=${chainId}`)
      .then((res) => res.json())
      .then((d: QsafeResponse) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [chainId]);

  if (!chainId || data === undefined || !data?.ok) return null;
  const chain = data.chains[0];
  if (!chain) return null;

  const tier = TIER_STYLE[chain.tier];

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.01em]">{chain.name} PQ Chain Scorecard</h3>
          <p className="text-sm text-[var(--text-muted)]">Blockchain-layer posture from the PQ Chain Scorecard</p>
        </div>
        <Link href="/blockchains" className="text-sm text-[var(--accent)] hover:underline">
          Leaderboard →
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="font-mono text-5xl font-bold" style={{ color: chain.color }}>
          {chain.pqScore}
        </span>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${tier.bg} ${tier.text}`}>
          {tier.label}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 text-sm text-[var(--text-muted)] sm:grid-cols-2">
        <p>
          <strong className="block text-[var(--text)]">Signature</strong>
          {chain.signature}
        </p>
        <p>
          <strong className="block text-[var(--text)]">Proof system</strong>
          {chain.proofSystem}
        </p>
        <p>
          <strong className="block text-[var(--text)]">Quantum risk</strong>
          {chain.quantumRisk}
        </p>
        <p>
          <strong className="block text-[var(--text)]">Rank</strong>#{chain.rank}
        </p>
      </div>
      {data.meta?.fetchedAt && (
        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Fetched {new Date(data.meta.fetchedAt).toUTCString()}
        </p>
      )}
    </div>
  );
}

function findChainId(target: string): string | undefined {
  const host = target.toLowerCase().replace(/^https?:\/\//, "").split(":")[0].split("/")[0];
  const map = domainMap as Record<string, string>;
  if (map[host]) return map[host];
  // Also check parent domain (e.g. www.ethereum.org -> ethereum.org)
  const parts = host.split(".");
  if (parts.length > 2) {
    const parent = parts.slice(-2).join(".");
    if (map[parent]) return map[parent];
  }
  return undefined;
}
