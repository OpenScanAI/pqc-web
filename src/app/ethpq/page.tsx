import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getEthpqData } from "@/lib/ethpq";
import Link from "next/link";

export const metadata = { title: "Ethereum Post-Quantum Research - PQCScanX" };
export const revalidate = 3600;

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default async function EthpqPage() {
  const data = await getEthpqData();

  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load ethpq data: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { stats, tracks, contributors, recentResults, bounty } = data;

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <div className="mb-4">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
            Research layer
          </p>
          <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
            Ethereum post-quantum research
          </h1>
        </div>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          Open research on Ethereum&apos;s migration to post-quantum cryptography. Proofs are checked in Lean,
          judged by a GenLayer validator jury, and credited onchain.
        </p>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatBox label="Researchers" value={stats.contributors} />
          <StatBox label="Credited proofs" value={stats.proofs} />
          <StatBox label="Submissions" value={stats.submissions} />
          <StatBox label="Bounty pool" value={formatUsd(stats.bountyPoolUsd)} />
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Tracks</h2>
              <Link href="/ethpq/tracks" className="text-xs text-[var(--accent)] hover:underline">
                View all →
              </Link>
            </div>
            <div className="space-y-3">
              {tracks.map((t) => (
                <Link
                  key={t.slug}
                  href={`/ethpq/tracks/${t.slug}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 transition hover:border-[var(--accent)]"
                >
                  <span className="font-medium capitalize">{t.label}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {t.submissions} submissions · {t.creditedProofs} credited
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Leaderboard</h2>
              <Link href="/ethpq/leaderboard" className="text-xs text-[var(--accent)] hover:underline">
                Full leaderboard →
              </Link>
            </div>
            <div className="space-y-3">
              {contributors.slice(0, 5).map((c) => (
                <div key={c.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium">
                    #{c.rank} {c.login}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{c.count} credited</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent proofs</h2>
            <Link href="/ethpq/leaderboard" className="text-xs text-[var(--accent)] hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {recentResults.slice(0, 4).map((r) => (
              <Link
                key={r.id}
                href={`/ethpq/contributions/${r.trackSlug}/${r.id}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
                    {r.track}
                  </span>
                  {r.formal && (
                    <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                      formal
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-[var(--text)]">{r.title}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  by {r.login} · {formatDate(r.submittedAt)}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {bounty && (
          <section className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active bounty program</p>
                <h2 className="mt-1 text-lg font-semibold">{bounty.title}</h2>
              </div>
              <Link href="/ethpq/bounties" className="text-xs text-[var(--accent)] hover:underline">
                View bounties →
              </Link>
            </div>
            <p className="mt-3 text-3xl font-bold text-[var(--accent)]">{formatUsd(bounty.totalReferencePoolUsd)}</p>
          </section>
        )}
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
