"use client";

import { useState, useMemo } from "react";
import { getEthpqData, getGithubPrUrl, type EthpqTrack } from "@/lib/ethpq";

type Tab = "overview" | "tracks" | "contributors" | "proofs" | "activity";

export default function EthpqResearchPanel() {
  const [tab, setTab] = useState<Tab>("overview");
  const [selectedTrack, setSelectedTrack] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const data = getEthpqData();

  const filteredProofs = useMemo(() => {
    let list = data.proofs;
    if (selectedTrack !== "all") {
      list = list.filter((p) => p.trackSlug === selectedTrack);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q)
      );
    }
    return list;
  }, [data.proofs, selectedTrack, searchQuery]);

  return (
    <div className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-4">
        {((
          [
            { id: "overview", label: "Overview" },
            { id: "tracks", label: "Tracks" },
            { id: "contributors", label: "Contributors" },
            { id: "proofs", label: "Proofs" },
            { id: "activity", label: "Activity" },
          ] as const
        )).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--bg)] text-[var(--text)] hover:opacity-85"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
              <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Active Tracks</div>
              <div className="mt-2 text-3xl font-extrabold">{data.tracks.length}</div>
              <div className="mt-1 text-xs text-emerald-400">Ethereum pnp.fun mirrored</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
              <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Verified Proofs</div>
              <div className="mt-2 text-3xl font-extrabold">
                {data.proofs.filter((p) => p.status === "verified").length}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">Across core clients</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
              <div className="text-xs uppercase text-[var(--text-muted)] font-bold">Contributors</div>
              <div className="mt-2 text-3xl font-extrabold">{data.contributors.length}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">Active researchers</div>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
            <h3 className="text-lg font-bold">About ethpq.org & pnp.fun Data Layer</h3>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Ethereum post-quantum cryptography research is actively coordinated across execution specs, go-ethereum, and devnets. This research layer mirrors activity.json and progress.json feeds directly, providing direct GitHub PR links and verifiable cryptographic proofs.
            </p>
            <div className="mt-4 flex gap-3">
              <a
                href="/ethpq"
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]"
              >
                Explore Full /ethpq Hub →
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Tracks */}
      {tab === "tracks" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {data.tracks.map((track) => (
            <div key={track.slug} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    {track.status}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">Repo: {track.repo}</span>
                </div>
                <h3 className="mt-3 text-lg font-bold">{track.name}</h3>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{track.description}</p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
                <span>{track.proofCount} proofs · {track.contributorCount} contributors</span>
                <a
                  href={`/ethpq/tracks/${track.slug}`}
                  className="font-semibold text-[var(--accent)] hover:underline"
                >
                  View track →
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Contributors */}
      {tab === "contributors" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {data.contributors.map((c) => (
            <div key={c.username} className="flex items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <img src={c.avatar} alt={c.name} className="h-12 w-12 rounded-full bg-slate-700" />
              <div className="flex-1">
                <h4 className="font-bold">{c.name}</h4>
                <p className="text-xs text-[var(--text-muted)]">@{c.username} · {c.contributions} contributions</p>
              </div>
              <div className="text-right">
                <span className="rounded-full bg-[var(--accent)]/10 px-3 py-1 text-xs font-bold text-[var(--accent)]">
                  {c.score} pts
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Proofs */}
      {tab === "proofs" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search proofs, titles, authors..."
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm text-[var(--text)] focus:outline-none"
            >
              <option value="all">All Tracks</option>
              {data.tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {filteredProofs.map((p) => (
              <div key={p.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                    {p.status}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{p.date} · @{p.author}</span>
                </div>
                <h4 className="mt-3 text-base font-bold">
                  <a href={`/ethpq/contributions/${p.trackSlug}/${p.id}`} className="hover:text-[var(--accent)]">
                    {p.title}
                  </a>
                </h4>
                <p className="mt-1 text-sm text-[var(--text-muted)]">{p.description}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <span className="font-mono text-[var(--text-muted)]">{p.hash ?? p.repo}</span>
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
      )}

      {/* Tab: Activity */}
      {tab === "activity" && (
        <div className="space-y-3">
          {data.activity.map((act) => (
            <div key={act.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-bold uppercase text-[var(--accent)]">{act.type}</span>
                  <span>•</span>
                  <span>{act.time}</span>
                  <span>•</span>
                  <span>@{act.author}</span>
                </div>
                <h4 className="mt-1 text-sm font-bold">{act.title}</h4>
              </div>
              {act.repo && act.prNumber && (
                <a
                  href={getGithubPrUrl(act.repo, act.prNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-semibold hover:border-[var(--accent)]"
                >
                  PR #{act.prNumber} ↗
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
