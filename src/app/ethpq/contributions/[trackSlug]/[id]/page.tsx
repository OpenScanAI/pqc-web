import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getContributionDetail, getEthpqData } from "@/lib/ethpq";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

interface ContributionPageProps {
  params: Promise<{ trackSlug: string; id: string }>;
}

export const revalidate = 3600;

export async function generateStaticParams() {
  const data = await getEthpqData();
  if (!data.ok) return [];
  return data.allResults.slice(0, 50).map((r) => ({ trackSlug: r.trackSlug, id: r.id }));
}

export async function generateMetadata({ params }: ContributionPageProps) {
  const { id } = await params;
  return { title: `${id} - Ethereum PQ Research - PQCScanX` };
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function githubAvatar(login: string, size = 64): string {
  return `https://github.com/${login}.png?size=${size}`;
}

function ethpqExternalUrl(trackSlug: string, id: string): string {
  return `https://ethpq.org/app/#/contributions/${trackSlug}/${id}`;
}

export default async function ContributionPage({ params }: ContributionPageProps) {
  const { trackSlug, id } = await params;
  const detail = await getContributionDetail(trackSlug, id);

  if (!detail) return notFound();

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <Link href={`/ethpq/tracks/${trackSlug}`} className="text-xs text-[var(--accent)] hover:underline">
          ← {detail.trackLabel}
        </Link>

        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.025em]">{detail.title}</h1>
        <p className="mt-2 font-mono text-xs text-[var(--text-muted)]">{id}</p>

        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold capitalize text-[var(--text-muted)]">
            {detail.trackLabel}
          </span>
          <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold capitalize text-[var(--text-muted)]">
            {detail.kind}
          </span>
          {detail.formal && (
            <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">formal</span>
          )}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 text-lg font-semibold">Claim</h2>
              <p className="text-sm text-[var(--text)]">{detail.claim}</p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 text-lg font-semibold">Novelty</h2>
              <p className="text-sm text-[var(--text)]">{detail.novelty}</p>
            </div>

            {detail.research_direction && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Research direction</h2>
                <p className="text-sm text-[var(--text)]">{detail.research_direction}</p>
              </div>
            )}

            {detail.priorArt.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Prior art</h2>
                <div className="space-y-4">
                  {detail.priorArt.map((pa, i) => (
                    <div key={i} className="border-b border-[var(--border)] pb-3 last:border-0">
                      <a
                        href={pa.reference}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-[var(--accent)] hover:underline"
                      >
                        {pa.title ?? pa.reference}
                      </a>
                      {pa.authors && <p className="text-xs text-[var(--text-muted)]">{pa.authors.join(", ")}</p>}
                      <p className="mt-1 text-sm text-[var(--text)]">{pa.relationship}</p>
                      {pa.priority_evidence && (
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{pa.priority_evidence}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.provenance.sources.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Provenance</h2>
                <p className="text-sm text-[var(--text-muted)]">{detail.provenance.discovery_basis}</p>
                <div className="mt-4 space-y-3">
                  {detail.provenance.sources.map((src, i) => (
                    <div key={i} className="text-sm">
                      <a
                        href={src.reference}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--accent)] hover:underline"
                      >
                        {src.title ?? src.reference}
                      </a>
                      <p className="text-[var(--text)]">{src.relationship}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.evidence.reproduce && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Evidence & reproduction</h2>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Kind</dt>
                    <dd>{detail.evidence.kind}</dd>
                  </div>
                  {detail.evidence.artifact_path && (
                    <div>
                      <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Artifact</dt>
                      <dd className="font-mono">{detail.evidence.artifact_path}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Reproduce</dt>
                    <dd className="whitespace-pre-wrap">{detail.evidence.reproduce}</dd>
                  </div>
                </dl>
              </div>
            )}

            {detail.attribution.contributions && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Attribution</h2>
                <p className="text-sm text-[var(--text)]">{detail.attribution.contributions}</p>
                {detail.attribution.wallet && (
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    Wallet: <span className="font-mono">{detail.attribution.wallet}</span>
                  </p>
                )}
              </div>
            )}

            {detail.limitations && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
                <h2 className="mb-3 text-lg font-semibold">Limitations</h2>
                <p className="text-sm text-[var(--text)]">{detail.limitations}</p>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <a
              href={detail.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl border border-[var(--accent)] bg-[var(--accent)] p-4 text-center text-sm font-semibold text-[var(--accent-ink)] transition hover:opacity-90"
            >
              Open PR on GitHub
            </a>
            <a
              href={ethpqExternalUrl(trackSlug, id)}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center text-sm font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Open on ethpq.org →
            </a>
            <Link
              href="/ethpq/leaderboard"
              className="block rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center text-sm font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              View leaderboard
            </Link>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <h3 className="mb-3 text-sm font-semibold">Details</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Image
                    src={githubAvatar(detail.authorLogin, 32)}
                    alt={detail.authorLogin}
                    width={20}
                    height={20}
                    unoptimized
                    className="h-5 w-5 rounded-full"
                  />
                  <a
                    href={`https://github.com/${detail.authorLogin}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--accent)] hover:underline"
                  >
                    {detail.authorLogin}
                  </a>
                </div>
                {detail.submittedAt && (
                  <div>
                    <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Submitted</p>
                    <p>{formatDate(detail.submittedAt)}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Track</p>
                  <p className="capitalize">{detail.trackLabel}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
