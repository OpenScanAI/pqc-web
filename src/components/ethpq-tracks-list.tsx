"use client";

import { getEthpqData } from "@/lib/ethpq";

export default function EthpqTracksList() {
  const data = getEthpqData();

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {data.tracks.map((track) => (
        <div key={track.slug} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                {track.status}
              </span>
              <span className="text-xs text-[var(--text-muted)] font-mono">{track.repo}</span>
            </div>
            <h2 className="mt-4 text-xl font-bold">
              <a href={`/ethpq/tracks/${track.slug}`} className="hover:text-[var(--accent)]">
                {track.name}
              </a>
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">{track.description}</p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
            <span>{track.proofCount} proofs · {track.contributorCount} contributors</span>
            <a
              href={`/ethpq/tracks/${track.slug}`}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--accent-ink)] transition hover:opacity-90"
            >
              Explore Track →
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}
