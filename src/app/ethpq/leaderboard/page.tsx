import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getEthpqData } from "@/lib/ethpq";
import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "Leaderboard - Ethereum PQ Research - PQCScanX" };
export const revalidate = 3600;

function githubAvatar(login: string, size = 64): string {
  return `https://github.com/${login}.png?size=${size}`;
}

export default async function LeaderboardPage() {
  const data = await getEthpqData();
  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load leaderboard: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { contributors, allResults } = data;

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em]">Researcher leaderboard</h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          Rankings by credited proofs across all Ethereum post-quantum research tracks.
        </p>

        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--bg)] text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Researcher</th>
                <th className="px-4 py-3">Tracks</th>
                <th className="px-4 py-3 text-right">Credited</th>
              </tr>
            </thead>
            <tbody>
              {contributors.map((c) => (
                <tr key={c.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="px-4 py-3 font-mono text-[var(--text-muted)]">#{c.rank}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Image
                        src={githubAvatar(c.login, 64)}
                        alt={c.login}
                        width={32}
                        height={32}
                        unoptimized
                        className="h-8 w-8 rounded-full border border-[var(--border)] bg-[var(--bg)]"
                      />
                      <a
                        href={`https://github.com/${c.login}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[var(--accent)] hover:underline"
                      >
                        {c.login}
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">{c.tracks.join(", ")}</td>
                  <td className="px-4 py-3 text-right font-mono">{c.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">All proofs</h2>
            <span className="text-xs text-[var(--text-muted)]">{allResults.length} results</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {allResults.map((r) => (
              <Link
                key={r.id}
                href={`/ethpq/contributions/${r.trackSlug}/${r.id}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
              >
                <div className="mb-2 flex items-center gap-2">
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
                <p className="mt-1 text-xs text-[var(--text-muted)]">by {r.login}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
