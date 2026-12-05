"use client";

import { useState } from "react";
import type { EthpqData, EthpqContributor, EthpqResult } from "@/lib/ethpq";

interface EthpqResearchPanelProps {
  data: EthpqData;
}

type Tab = "overview" | "contributors" | "proofs" | "bounties";

const TAB_LABELS: Record<Tab, string> = {
  overview: "Overview",
  contributors: "Contributors",
  proofs: "Recent proofs",
  bounties: "Bounties",
};

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function EthpqResearchPanel({ data }: EthpqResearchPanelProps) {
  const [tab, setTab] = useState<Tab>("overview");

  if (!data.ok) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        Could not load ethpq research data: {data.error}
      </div>
    );
  }

  const { stats, contributors, recentResults, bounty } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
              tab === t
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] hover:opacity-85"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab stats={stats} bounty={bounty} />}
      {tab === "contributors" && <ContributorsTab contributors={contributors} />}
      {tab === "proofs" && <ProofsTab results={recentResults} />}
      {tab === "bounties" && <BountiesTab bounty={bounty} />}

      <p className="text-xs text-[var(--text-muted)]">
        Data sourced from{" "}
        <a
          href="https://ethpq.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] hover:underline"
        >
          ethpq.org
        </a>{" "}
        via pnp.fun public feeds.
      </p>
    </div>
  );
}

function OverviewTab({ stats, bounty }: { stats: EthpqData["stats"]; bounty: EthpqData["bounty"] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label="Researchers" value={stats.contributors} />
        <StatBox label="Credited proofs" value={stats.proofs} />
        <StatBox label="Submissions" value={stats.submissions} />
        <StatBox label="Bounty pool" value={formatUsd(stats.bountyPoolUsd)} />
      </div>
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <h3 className="mb-2 text-lg font-semibold">Ethereum post-quantum research</h3>
        <p className="text-sm text-[var(--text-muted)]">
          ethpq.org coordinates open research on Ethereum&apos;s migration to post-quantum cryptography. Proofs are
          checked in Lean, judged by a GenLayer validator jury, and credited onchain. Our scorecard links this research
          progress to the chains that depend on it.
        </p>
        {bounty && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active program</p>
            <p className="text-sm text-[var(--text)]">{bounty.title}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ContributorsTab({ contributors }: { contributors: EthpqContributor[] }) {
  if (contributors.length === 0) {
    return <Empty>No contributor data available.</Empty>;
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-[var(--border)] bg-[var(--bg)] text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Researcher</th>
            <th className="px-4 py-3">Tracks</th>
            <th className="px-4 py-3 text-right">Credited</th>
          </tr>
        </thead>
        <tbody>
          {contributors.map((c) => (
            <tr key={c.id} className="border-b border-[var(--border)] last:border-0">
              <td className="px-4 py-3 font-mono text-[var(--text-muted)">#{c.rank}</td>
              <td className="px-4 py-3 font-medium">
                <a
                  href={`https://github.com/${c.login}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline"
                >
                  {c.login}
                </a>
              </td>
              <td className="px-4 py-3 text-[var(--text-muted)]">{c.tracks.join(", ")}</td>
              <td className="px-4 py-3 text-right font-mono">{c.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProofsTab({ results }: { results: EthpqResult[] }) {
  if (results.length === 0) {
    return <Empty>No recent proof data available.</Empty>;
  }
  return (
    <div className="space-y-3">
      {results.map((r) => (
        <div
          key={r.id}
          className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
              {r.track}
            </span>
            {r.formal && (
              <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                formal
              </span>
            )}
            <span className="ml-auto text-xs text-[var(--text-muted)]">{formatDate(r.submittedAt)}</span>
          </div>
          <p className="text-sm font-medium text-[var(--text)]">{r.title}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">by {r.login}</p>
        </div>
      ))}
    </div>
  );
}

function BountiesTab({ bounty }: { bounty: EthpqData["bounty"] }) {
  if (!bounty) {
    return <Empty>No bounty data available.</Empty>;
  }
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active program</p>
        <h3 className="mt-1 text-lg font-semibold">{bounty.title}</h3>
        <p className="mt-1 text-sm text-[var(--text-muted)]">Operated by {bounty.operator}</p>
        <p className="mt-3 text-3xl font-bold text-[var(--accent)]">{formatUsd(bounty.totalReferencePoolUsd)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {bounty.challenges.map((ch) => (
          <div key={ch.key} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">{ch.key}</p>
            <p className="mt-1 text-xl font-bold text-[var(--text)]">{formatUsd(ch.amountUsd)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center">
      <span className="block font-mono text-2xl font-bold text-[var(--accent)]">{value}</span>
      <span className="text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-muted)]">{children}</p>;
}
