import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getContributionGithubUrl, getEthpqData } from "@/lib/ethpq";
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

function formatDate(iso: string): string {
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
  const data = await getEthpqData();
  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load contribution data: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const result = data.allResults.find((r) => r.trackSlug === trackSlug && r.id === id);
  const activity = data.activity.find((a) => a.trackSlug === trackSlug && a.id === id);

  if (!result && !activity) return notFound();

  const title = result?.title ?? id;
  const login = result?.login;
  const submittedAt = result?.submittedAt;
  const formal = result?.formal ?? false;
  const trackLabel = trackSlug.replace(/-/g, " ");
  const githubUrl = getContributionGithubUrl(trackSlug, id);

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <Link href={`/ethpq/tracks/${trackSlug}`} className="text-xs text-[var(--accent)] hover:underline">
          ← {trackLabel}
        </Link>

        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.025em]">{title}</h1>
        <p className="mt-2 font-mono text-xs text-[var(--text-muted)]">{id}</p>

        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold capitalize text-[var(--text-muted)]">
            {trackLabel}
          </span>
          {formal && (
            <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">formal</span>
          )}
          {activity?.creditedProof && (
            <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">credited</span>
          )}
          {activity?.final && (
            <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
              final
            </span>
          )}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 text-lg font-semibold">Details</h2>
              <dl className="space-y-3 text-sm">
                {login && (
                  <div className="flex items-center gap-3">
                    <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Author</dt>
                    <dd className="flex items-center gap-2">
                      <Image src={githubAvatar(login, 32)} alt={login} width={20} height={20} unoptimized className="h-5 w-5 rounded-full" />
                      <a
                        href={`https://github.com/${login}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--accent)] hover:underline"
                      >
                        {login}
                      </a>
                    </dd>
                  </div>
                )}
                {submittedAt && (
                  <div className="flex items-center gap-3">
                    <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Submitted</dt>
                    <dd>{formatDate(submittedAt)}</dd>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Track</dt>
                  <dd className="capitalize">{trackLabel}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 text-lg font-semibold">About this page</h2>
              <p className="text-sm text-[var(--text-muted)]">
                This is a mirrored view of an entry from the ethpq.org research program. The original proof, review
                discussion, and onchain credit are on ethpq.org and the linked GitHub repositories.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <a
              href={ethpqExternalUrl(trackSlug, id)}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl border border-[var(--accent)] bg-[var(--accent)] p-4 text-center text-sm font-semibold text-[var(--accent-ink)] transition hover:opacity-90"
            >
              Open on ethpq.org →
            </a>
            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center text-sm font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                Open PR on GitHub
              </a>
            )}
            <Link
              href="/ethpq/leaderboard"
              className="block rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 text-center text-sm font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              View leaderboard
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
