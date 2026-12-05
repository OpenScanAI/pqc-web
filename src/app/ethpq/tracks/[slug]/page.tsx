import type { Metadata } from "next";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import EthpqTrackDetail from "@/components/ethpq-track-detail";
import { getEthpqData } from "@/lib/ethpq";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = getEthpqData();
  const track = data.tracks.find((t) => t.slug === slug);
  return {
    title: track ? `${track.name} — EthPQ Research` : "Track Detail — EthPQ",
    description: track?.description ?? "Ethereum post-quantum research track details.",
  };
}

export default async function TrackDetailPage({ params }: Props) {
  const { slug } = await params;
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
      <Nav />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap gap-3">
          <a href="/ethpq" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Overview</a>
          <a href="/ethpq/tracks" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Tracks</a>
          <a href="/ethpq/leaderboard" className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:opacity-85">Leaderboard & Proofs</a>
        </div>

        <EthpqTrackDetail slug={slug} />
      </div>
      <Footer />
    </main>
  );
}
