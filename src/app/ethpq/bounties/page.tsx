import Nav from "@/components/nav";
import Footer from "@/components/footer";
import { getEthpqData } from "@/lib/ethpq";

export const metadata = { title: "Bounties - Ethereum PQ Research - PQCScanX" };
export const revalidate = 3600;

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default async function BountiesPage() {
  const data = await getEthpqData();
  if (!data.ok) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Could not load bounties: {data.error}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { bounty } = data;
  if (!bounty) {
    return (
      <div className="min-h-[100dvh]">
        <Nav />
        <main className="mx-auto max-w-[1100px] px-6 py-16">
          <p className="text-sm text-[var(--text-muted)]">No bounty data available.</p>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[1100px] px-6 py-16">
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em]">Bounty program</h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          Active challenges and rewards for advancing Ethereum&apos;s post-quantum cryptography migration.
        </p>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active program</p>
          <h2 className="mt-1 text-2xl font-semibold">{bounty.title}</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Operated by {bounty.operator} ({bounty.organization})
          </p>
          <p className="mt-4 text-4xl font-bold text-[var(--accent)]">{formatUsd(bounty.totalReferencePoolUsd)}</p>
          <a
            href={bounty.initiativeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm text-[var(--accent)] hover:underline"
          >
            Visit program page →
          </a>
        </div>

        <div className="mt-12 space-y-4">
          <h2 className="text-lg font-semibold">Challenges</h2>
          {bounty.challenges.map((ch) => (
            <div key={ch.key} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">
                    Challenge {ch.number}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">{ch.title}</h3>
                </div>
                <p className="text-2xl font-bold text-[var(--accent)]">{formatUsd(ch.amountUsd)}</p>
              </div>
              {ch.repositories.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {ch.repositories.map((repo) => (
                    <a
                      key={repo}
                      href={`https://github.com/${repo}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {repo}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {bounty.coSponsorshipTiers.length > 0 && (
          <div className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
            <h2 className="mb-4 text-lg font-semibold">Co-sponsorship tiers</h2>
            <div className="space-y-3">
              {bounty.coSponsorshipTiers.map((tier) => (
                <div key={tier.tierId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{tier.name}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    min {formatUsd(tier.minCommitmentUsd)} · recommended {formatUsd(tier.recommendedCommitmentUsd)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <h2 className="mb-4 text-lg font-semibold">Settlement mechanics</h2>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Ledger contract</dt>
              <dd className="font-mono">{bounty.settlement.ledgerContract}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Chain ID</dt>
              <dd className="font-mono">{bounty.settlement.chainId}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Lean toolchain</dt>
              <dd className="font-mono">{bounty.settlement.leanToolchain}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.1em] text-[var(--text-muted)]">Lean commit</dt>
              <dd className="truncate font-mono">{bounty.settlement.leanCommit}</dd>
            </div>
          </dl>
        </div>
      </main>
      <Footer />
    </div>
  );
}
