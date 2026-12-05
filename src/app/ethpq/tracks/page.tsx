import type { Metadata } from "next";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import EthpqTracksList from "@/components/ethpq-tracks-list";

export const metadata: Metadata = {
  title: "EthPQ Research Tracks — PQCScanX",
  description: "Explore Ethereum post-quantum research tracks and associated GitHub PRs.",
};

export default function EthpqTracksPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
      <Nav />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Research Tracks
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Active research tracks across Ethereum post-quantum clients, signatures, and execution layers.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <a href="/ethpq" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Overview</a>
          <a href="/ethpq/tracks" className="rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]">Tracks</a>
          <a href="/ethpq/leaderboard" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Leaderboard & Proofs</a>
        </div>

        <EthpqTracksList />
      </div>
      <Footer />
    </main>
  );
}
