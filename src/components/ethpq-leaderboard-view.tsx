"use client";

import { useState, useMemo } from "react";
import { getEthpqData, getGithubPrUrl } from "@/lib/ethpq";

export default function EthpqLeaderboardView() {
  const [query, setQuery] = useState("");
  const data = getEthpqData();

  const filteredProofs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.proofs;
    return data.proofs.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [data.proofs, query]);

  return (
    <div className="space-y-12">
      {/* Leaderboard Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
        <h2 className="text-xl font-bold mb-6">Researcher Leaderboard</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="pb-3">Rank</th>
                <th className="pb-3">Researcher</th>
                <th className="pb-3">Contributions</th>
                <th className="pb-3 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.contributors.map((c, i) => (
                <tr key={c.username} className="hover:bg-[var(--bg)] transition">
                  <td className="py-4 font-bold">#{i + 1}</td>
                  <td className="py-4">
                    <div className="flex items-center gap-3">
                      <img src={c.avatar} alt={c.name} className="h-8 w-8 rounded-full bg-slate-700" />
                      <div>
                        <div className="font-bold">{c.name}</div>
                        <div className="text-xs text-[var(--text-muted)]">@{c.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 text-[var(--text-muted)]">{c.contributions} PRs / proofs</td>
                  <td className="py-4 text-right font-bold text-[var(--accent)]">{c.score} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Proofs Directory */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <h2 className="text-xl font-bold">All Cryptographic Proofs</h2>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search proofs, PRs, authors..."
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="space-y-4">
          {filteredProofs.map((p) => (
            <div key={p.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-emerald-300 uppercase">{p.status}</span>
                <span>{p.date} · Track: {p.trackSlug} · @{p.author}</span>
              </div>
              <h3 className="mt-3 text-lg font-bold">
                <a href={`/ethpq/contributions/${p.trackSlug}/${p.id}`} className="hover:text-[var(--accent)]">
                  {p.title}
                </a>
              </h3>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{p.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                <span className="font-mono text-[var(--text-muted)]">Hash: {p.hash ?? "N/A"}</span>
                <a
                  href={getGithubPrUrl(p.repo, p.prNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  GitHub PR #{p.prNumber} ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
