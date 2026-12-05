"use client";

import { getEthpqData, getGithubPrUrl } from "@/lib/ethpq";

export default function EthpqHubOverview() {
  const data = getEthpqData();

  return (
    <div className="space-y-8">
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Total Tracks</div>
          <div className="mt-2 text-3xl font-extrabold">{data.tracks.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Researchers</div>
          <div className="mt-2 text-3xl font-extrabold">{data.contributors.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Cryptographic Proofs</div>
          <div className="mt-2 text-3xl font-extrabold">{data.proofs.length}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="text-xs uppercase text-[var(--text-muted)] font-bold">GitHub Integration</div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-400">Active</div>
        </div>
      </div>

      {/* Tracks Grid Preview */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Active Research Tracks</h2>
          <a href="/ethpq/tracks" className="text-xs font-semibold text-[var(--accent)] hover:underline">
            View all tracks →
          </a>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {data.tracks.map((t) => (
            <div key={t.slug} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  {t.status}
                </span>
                <span className="text-xs text-[var(--text-muted)]">{t.proofCount} proofs</span>
              </div>
              <h3 className="mt-3 text-lg font-bold">
                <a href={`/ethpq/tracks/${t.slug}`} className="hover:text-[var(--accent)]">
                  {t.name}
                </a>
              </h3>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{t.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard Preview & Recent Proofs */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Top Contributors</h2>
            <a href="/ethpq/leaderboard" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              Full Leaderboard →
            </a>
          </div>
          <div className="space-y-4">
            {data.contributors.slice(0, 3).map((c) => (
              <div key={c.username} className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center gap-3">
                  <img src={c.avatar} alt={c.name} className="h-10 w-10 rounded-full bg-slate-700" />
                  <div>
                    <div className="font-bold text-sm">{c.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">@{c.username}</div>
                  </div>
                </div>
                <span className="rounded-full bg-[var(--accent)]/10 px-3 py-1 text-xs font-bold text-[var(--accent)]">
                  {c.score} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Recent Proofs</h2>
            <a href="/ethpq/leaderboard" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              All Proofs →
            </a>
          </div>
          <div className="space-y-4">
            {data.proofs.slice(0, 3).map((p) => (
              <div key={p.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="text-emerald-300 font-semibold">{p.status}</span>
                  <span>@{p.author}</span>
                </div>
                <div className="mt-2 font-bold text-sm">
                  <a href={`/ethpq/contributions/${p.trackSlug}/${p.id}`} className="hover:text-[var(--accent)]">
                    {p.title}
                  </a>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">{p.date}</span>
                  <a
                    href={getGithubPrUrl(p.repo, p.prNumber)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    PR #{p.prNumber} ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
