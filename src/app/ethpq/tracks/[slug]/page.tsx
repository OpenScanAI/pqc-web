import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { formatTrack, getContributionGithubUrl, getTrackDetail } from "@/lib/ethpq";
import Link from "next/link";
import { notFound } from "next/navigation";

interface TrackPageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;

export async function generateStaticParams() {
  const { getEthpqData } = await import("@/lib/ethpq");
  const data = await getEthpqData();
  if (!data.ok) return [];
  return data.tracks.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: TrackPageProps) {
  const { slug } = await params;
  const label = formatTrack(slug);
  return { title: `${label} - XDC PQ Research - PQCScanX` };
}

export default async function TrackPage({ params }: TrackPageProps) {
  const { slug } = await params;
  const detail = await getTrackDetail(slug);
  if (!detail) return notFound();

  const { track, proofs, contributors, activity } = detail;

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
              {contributors.length === 0 && <p className="text-sm text-[var(--text-muted)]">No contributors yet.</p>}
              {contributors.map((c, i) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                >
                  <span className="font-medium">
                    #{i + 1} {c.login}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {c.creditedProofs} credited / {c.submissions} submissions
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-lg font-semibold">Recent proofs</h2>
            <div className="space-y-3">
              {proofs.length === 0 && <p className="text-sm text-[var(--text-muted)]">No proofs yet.</p>}
              {proofs.slice(0, 8).map((p) => {
                const githubUrl = getContributionGithubUrl(track.slug, p.id);
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      {p.creditedProof && (
                        <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          credited
                        </span>
                      )}
                      {p.final && (
                        <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                          final
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/ethpq/contributions/${track.slug}/${p.id}`}
                      className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
                    >
                      {p.title ?? `PR #${p.prNumber}`}
                    </Link>
                    {githubUrl && (
                      <a
                        href={githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-xs text-[var(--accent)] hover:underline"
                      >
                        GitHub →
                      </a>
                    )}
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {p.login ? `by ${p.login}` : p.id}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <section className="mt-12">
          <h2 className="mb-4 text-lg font-semibold">All activity</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {activity.map((a) => {
              const githubUrl = getContributionGithubUrl(a.trackSlug, a.id);
              return (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/ethpq/contributions/${a.trackSlug}/${a.id}`}
                      className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
                    >
                      {a.id}
                    </Link>
                    {githubUrl && (
                      <a
                        href={githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-xs text-[var(--accent)] hover:underline"
                      >
                        GitHub →
                      </a>
                    )}
                  </div>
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
                </div>
              );
            })}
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
