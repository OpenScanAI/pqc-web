"use client";

import { getEthpqData, getGithubPrUrl } from "@/lib/ethpq";

export default function EthpqTrackDetail({ slug }: { slug: string }) {
  const data = getEthpqData();
  const track = data.tracks.find((t) => t.slug === slug);
  const proofs = data.proofs.filter((p) => p.trackSlug === slug);
  const contributors = data.contributors.filter((c) => c.tracks.includes(slug));

  if (!track) {
    return (
      <div className="py-12 text-center">
        <h1 className="text-2xl font-bold">Track not found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">The requested research track does not exist.</p>
        <a href="/ethpq/tracks" className="mt-4 inline-block text-sm font-semibold text-[var(--accent)]">
          ← Back to Tracks
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            {track.status}
          </span>
          <span className="text-xs font-mono text-[var(--text-muted)]">Repository: {track.repo}</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold">{track.name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[var(--text-muted)] sm:text-base">{track.description}</p>

        <div className="mt-6 flex gap-6 border-t border-[var(--border)] pt-4 text-sm">
          <div><strong>{proofs.length}</strong> Proofs verified</div>
          <div><strong>{contributors.length}</strong> Active contributors</div>
        </div>
      </div>

      {/* Proofs in this Track */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:p-8">
        <h2 className="text-xl font-bold mb-6">Proofs & Pull Requests</h2>
        <div className="space-y-4">
          {proofs.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No proofs recorded for this track yet.</p>
          ) : (
            proofs.map((p) => (
              <div key={p.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-semibold text-emerald-300">{p.status}</span>
                  <span>{p.date} · @{p.author}</span>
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
