"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { QsafeChain } from "@/lib/qsafe";

interface QsafeResponse {
  ok: boolean;
  chains: QsafeChain[];
  meta?: { total: number; fetchedAt: string };
  error?: string;
}

export default function QsafeWidget() {
  const [data, setData] = useState<QsafeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/qsafe")
      .then((res) => res.json())
      .then((d: QsafeResponse) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <p className="text-sm text-[var(--text-muted)]">Loading PQ Chain Scorecard…</p>
      </div>
    );
  }

  if (!data?.ok) return null;

  const chains = data.chains;
  const ready = chains.filter((c) => c.tier === "quantum-ready").length;
  const exposed = chains.filter((c) => c.tier === "at-risk" || c.tier === "critical").length;
  const avg = chains.length ? Math.round(chains.reduce((sum, c) => sum + c.pqScore, 0) / chains.length) : 0;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold tracking-[-0.01em]">PQ Chain Scorecard</h3>
        <Link href="/blockchains" className="text-sm text-[var(--accent)] hover:underline">
          View leaderboard →
        </Link>
      </div>
      <p className="mb-4 text-sm text-[var(--text-muted)]">
        Blockchain quantum-security rankings: signature schemes, proof systems, and migration readiness.
      </p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Chains" value={chains.length} />
        <Stat label="Ready" value={ready} valueClass="text-emerald-300" />
        <Stat label="Exposed" value={exposed} valueClass="text-red-300" />
        <Stat label="Avg PQ" value={avg} />
      </div>
      {data.meta?.fetchedAt && (
        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Fetched {new Date(data.meta.fetchedAt).toUTCString()}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, valueClass = "" }: { label: string; value: number; valueClass?: string }) {
  return (
    <div className="text-center">
      <span className={`block font-mono text-2xl font-bold ${valueClass}`}>{value}</span>
      <span className="text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
    </div>
  );
}
