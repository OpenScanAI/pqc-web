import type { Metadata } from "next";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import EthpqHubOverview from "@/components/ethpq-hub-overview";

export const metadata: Metadata = {
  title: "EthPQ Research Hub — PQCScanX",
  description: "Dedicated Ethereum post-quantum cryptography research hub mirroring ethpq.org and pnp.fun feeds.",
};

export default function EthpqHubPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
      <Nav />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--accent)] mb-4">
            <span>ethpq.org hub</span>
            <span className="text-[var(--text-muted)">•</span>
            <span>pnp.fun mirror</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            EthPQ Research Hub
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-muted)] sm:text-base">
            Comprehensive overview of Ethereum post-quantum cryptography research tracks, recent proofs, contributor leaderboards, and GitHub pull requests.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <a href="/ethpq" className="rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]">Overview</a>
          <a href="/ethpq/tracks" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Tracks</a>
          <a href="/ethpq/leaderboard" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Leaderboard & Proofs</a>
          <a href="/blockchains" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">← Back to Blockchains</a>
        </div>

        <EthpqHubOverview />
      </div>
      <Footer />
    </main>
  );
}
