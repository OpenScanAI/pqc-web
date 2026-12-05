"use client";

import { getEthpqData, getGithubPrUrl } from "@/lib/ethpq";

export default function EthpqContributionDetail({
  trackSlug,
  id,
}: {
  trackSlug: string;
  id: string;
}) {
  const data = getEthpqData();
  const proof = data.proofs.find((p) => p.id === id && p.trackSlug === trackSlug);

  if (!proof) {
    return (
      <div className="py-12 text-center">
        <h1 className="text-2xl font-bold">Contribution not found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">The requested contribution or proof does not exist.</p>
        <a href="/ethpq/leaderboard" className="mt-4 inline-block text-sm font-semibold text-[var(--accent)]">
          ← Back to Leaderboard & Proofs
        </a>
      </div>
    );
  }

  const githubUrl = getGithubPrUrl(proof.repo, proof.prNumber);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span className="rounded-full bg-emerald-400/10 px-3 py-1 font-semibold text-emerald-300">
            {proof.status}
          </span>
          <span>{proof.date} · Track: {proof.trackSlug}</span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold">{proof.title}</h1>
        <p className="mt-2 text-base text-[var(--text-muted)]">{proof.description}</p>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border)] pt-6 text-sm">
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase font-bold">Author</div>
            <div className="mt-1 font-bold">@{proof.author}</div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase font-bold">Repository</div>
            <div className="mt-1 font-mono text-xs">{proof.repo}</div>
          </div>
        </div>

        {proof.hash && (
          <div className="mt-6">
            <div className="text-xs text-[var(--text-muted)] uppercase font-bold">Cryptographic Hash / Witness</div>
            <div className="mt-1 rounded-xl bg-[var(--bg)] p-3 font-mono text-xs text-[var(--accent)]">
              {proof.hash}
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-4">
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] transition hover:opacity-90"
          >
            View GitHub PR #{proof.prNumber} ↗
          </a>
          <a
            href="https://ethpq.org"
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-6 py-3 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)]"
          >
            Visit ethpq.org ↗
          </a>
        </div>
      </div>

      <div>
        <a href="/ethpq/leaderboard" className="text-sm font-semibold text-[var(--accent)] hover:underline">
          ← Back to Leaderboard & Proofs
        </a>
      </div>
    </div>
  );
}
