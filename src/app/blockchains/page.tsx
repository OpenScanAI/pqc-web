import type { Metadata } from "next";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import QsafeLeaderboard from "@/components/qsafe-leaderboard";
import EthpqResearchPanel from "@/components/ethpq-research-panel";

export const metadata: Metadata = {
  title: "PQ Chain Scorecard & Ethereum Research — PQCScanX",
  description: "Rankings of blockchain post-quantum cryptography readiness and Ethereum ethpq.org research layer.",
};

export default function BlockchainsPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
      <Nav />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--accent)] mb-4">
            <span>QSAFE & EthPQ</span>
            <span className="text-[var(--text-muted)">•</span>
            <span>Layer 1 Quantum Security</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Quantum-secure blockchains & research
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-[var(--text-muted)] sm:text-base">
            Evaluating blockchain post-quantum readiness via QSAFE indices and integrated Ethereum pq-devnet research, tracks, and proofs.
          </p>
        </div>

        {/* QSAFE Leaderboard */}
        <section className="mb-16">
          <h2 className="text-xl font-bold mb-6">QSAFE Chain Scorecard</h2>
          <QsafeLeaderboard />
        </section>

        {/* Enhanced EthPQ Research Layer Section */}
        <section className="mt-16 border-t border-[var(--border)] pt-12">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
            <div>
              <h2 className="text-xl font-bold">Ethereum Post-Quantum Research Layer</h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Track Ethereum pnp.fun / ethpq.org research feeds, proofs, contributors, and active tracks directly.
              </p>
            </div>
            <div className="mt-4 md:mt-0">
              <a
                href="/ethpq"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] hover:opacity-90 transition"
              >
                Open Dedicated /ethpq Hub →
              </a>
            </div>
          </div>
          <EthpqResearchPanel />
        </section>
      </div>
      <Footer />
    </main>
  );
}
