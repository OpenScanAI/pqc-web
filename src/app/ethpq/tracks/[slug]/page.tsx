import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getEthpqData } from "@/lib/ethpq";
import Link from "next/link";
import { notFound } from "next/navigation";

interface TrackPageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;

export async function generateStaticParams() {
  const data = await getEthpqData();
  if (!data.ok) return [];
  return data.tracks.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: TrackPageProps) {
  const { slug } = await params;
  const label = slug.replace(/-/g, " ");
  return { title: `${label} - Ethereum PQ Research - PQCScanX` };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default async function TrackPage({ params }: TrackPageProps) {
  const { slug } = await params;
  const data = await getEthpqData();
  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load track data: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const track = data.tracks.find((t) => t.slug === slug);
  if (!track) return notFound();

  const trackResults = data.allResults.filter((r) => r.trackSlug === slug);
  const trackContributors = data.contributors.filter((c) => c.tracks.includes(track.label));
  const trackActivity = data.activity.filter((a) => a.trackSlug === slug);

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <div className="mb-4">
          <Link href="/ethpq/tracks" className="text-xs text-[var(--accent)] hover:underline">
            ← All tracks
          </Link>
          <h1 className="mt-4 text-4xl font-semibold capitalize tracking-[-0.025em]">{track.label}</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{track.slug}</p>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-4">
          <StatBox label="Submissions" value={track.submissions} />
          <StatBox label="Credited proofs" value={track.creditedProofs} />
          <StatBox label="Researchers" value={track.researchers} />
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="mb-4 text-lg font-semibold">Top contributors</h2>
            <div className="space-y-3">
              {trackContributors.length === 0 && <p className="text-sm text-[var(--text-muted)]">No contributors yet.</p>}
              {trackContributors.slice(0, 10).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                >
                  <span className="font-medium">
                    #{c.rank} {c.login}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{c.count} credited</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-lg font-semibold">Recent proofs</h2>
            <div className="space-y-3">
              {trackResults.length === 0 && <p className="text-sm text-[var(--text-muted)]">No proofs yet.</p>}
              {trackResults.slice(0, 8).map((r) => (
                <Link
                  key={r.id}
                  href={`/ethpq/contributions/${r.trackSlug}/${r.id}`}
                  className="block rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
                >
                  <div className="mb-2 flex items-center gap-2">
                    {r.formal && (
                      <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        formal
                      </span>
                    )}
                    <span className="ml-auto text-xs text-[var(--text-muted)]">{formatDate(r.submittedAt)}</span>
                  </div>
                  <p className="text-sm font-medium text-[var(--text)]">{r.title}</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">by {r.login}</p>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12">
          <h2 className="mb-4 text-lg font-semibold">Recent activity</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {trackActivity.slice(0, 12).map((a) => (
              <Link
                key={a.id}
                href={`/ethpq/contributions/${a.trackSlug}/${a.id}`}
                className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
              >
                <span className="truncate text-sm font-medium">{a.id}</span>
                <div className="flex items-center gap-2">
                  {a.creditedProof && (
                    <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      credited
                    </span>
                  )}
                  {a.final && (
                    <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                      final
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center">
      <span className="block font-mono text-2xl font-bold text-[var(--accent)]">{value}</span>
      <span className="text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
    </div>
  );
}
