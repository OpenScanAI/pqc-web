import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getEthpqData } from "@/lib/ethpq";
import Link from "next/link";

export const metadata = { title: "Tracks - Ethereum PQ Research - PQCScanX" };
export const revalidate = 3600;

export default async function TracksPage() {
  const data = await getEthpqData();
  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load tracks: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em]">Research tracks</h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          The ethpq.org program is organized into four tracks. Click a track to see its submissions, contributors, and proofs.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {data.tracks.map((t) => (
            <Link
              key={t.slug}
              href={`/ethpq/tracks/${t.slug}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 transition hover:border-[var(--accent)]"
            >
              <h2 className="text-lg font-semibold capitalize">{t.label}</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{t.slug}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="font-mono text-xl font-bold text-[var(--accent)]">{t.submissions}</p>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">submissions</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-[var(--accent)]">{t.creditedProofs}</p>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">credited</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-[var(--accent)]">{t.researchers}</p>
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">researchers</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
