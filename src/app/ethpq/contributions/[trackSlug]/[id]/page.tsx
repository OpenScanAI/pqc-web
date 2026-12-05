import type { Metadata } from "next";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import EthpqContributionDetail from "@/components/ethpq-contribution-detail";
import { getEthpqData } from "@/lib/ethpq";

interface Props {
  params: Promise<{ trackSlug: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { trackSlug, id } = await params;
  const data = getEthpqData();
  const item = data.proofs.find((p) => p.id === id && p.trackSlug === trackSlug) ?? data.activity.find((a) => a.id === id);
  return {
    title: item ? `${item.title} — EthPQ Contribution` : "Contribution Detail — EthPQ",
    description: item?.description ?? "Detailed view of Ethereum post-quantum research contribution.",
  };
}

export default async function ContributionPage({ params }: Props) {
  const { trackSlug, id } = await params;
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
      <Nav />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap gap-3">
          <a href="/ethpq" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Overview</a>
          <a href="/ethpq/tracks" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Tracks</a>
          <a href="/ethpq/leaderboard" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Leaderboard & Proofs</a>
        </div>

        <EthpqContributionDetail trackSlug={trackSlug} id={id} />
      </div>
      <Footer />
    </main>
  );
}
