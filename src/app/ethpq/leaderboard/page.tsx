import Nav from "@/components/nav";
import Footer from "@/components/footer";
import EthpqProofCard from "@/components/ethpq-proof-card";
import { getEthpqData } from "@/lib/ethpq";
import Image from "next/image";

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
              <EthpqProofCard key={r.id} result={r} />
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
