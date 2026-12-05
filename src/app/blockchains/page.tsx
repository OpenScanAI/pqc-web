import Nav from "@/components/nav";
import Footer from "@/components/footer";
import QsafeLeaderboard from "@/components/qsafe-leaderboard";
import QsafeShareMenu from "@/components/qsafe-share-menu";
import EthpqResearchPanel from "@/components/ethpq-research-panel";
import { getEthpqData } from "@/lib/ethpq";

export const metadata = { title: "Blockchains - PQCScanX" };
export const revalidate = 3600;

export default async function BlockchainsPage() {
  const ethpq = await getEthpqData();

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
              PQ Chain Scorecard
            </p>
            <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
              Quantum-secure blockchains
            </h1>
          </div>
          <QsafeShareMenu />
        </div>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          Rankings by post-quantum cryptography readiness.
        </p>
        <QsafeLeaderboard />

        <section className="mt-16">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
            Research layer
          </p>
          <h2 className="mb-6 text-2xl font-semibold tracking-[-0.02em]">
            Ethereum post-quantum research
          </h2>
          <EthpqResearchPanel data={ethpq} />
        </section>
      </main>
      <Footer />
    </div>
  );
}
