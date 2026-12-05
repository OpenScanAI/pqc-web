"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getContributionGithubUrl } from "@/lib/ethpq";
import type { EthpqData, EthpqContributor, EthpqResult, EthpqTrack, EthpqActivityRow, EthpqBounty } from "@/lib/ethpq";

interface EthpqResearchPanelProps {
  data: EthpqData;
}

type Tab = "overview" | "tracks" | "contributors" | "proofs" | "activity" | "bounties";

const TAB_LABELS: Record<Tab, string> = {
  overview: "Overview",
  tracks: "Tracks",
  contributors: "Contributors",
  proofs: "Proofs",
  activity: "Activity",
  bounties: "Bounties",
};

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function githubAvatar(login: string, size = 40): string {
  return `https://github.com/${login}.png?size=${size}`;
}

const ETHPQ_BASE = "/ethpq";

const TRACK_URLS: Record<string, string> = {
  "post-quantum-signatures": `${ETHPQ_BASE}/tracks/post-quantum-signatures`,
  "keccak-proving": `${ETHPQ_BASE}/tracks/keccak-proving`,
  "pq-evm-blueprints": `${ETHPQ_BASE}/tracks/pq-evm-blueprints`,
  "verified-ethereum": `${ETHPQ_BASE}/tracks/verified-ethereum`,
};

function contributionUrl(trackSlug: string, id: string): string {
  return `${ETHPQ_BASE}/contributions/${trackSlug}/${id}`;
}

export default function EthpqResearchPanel({ data }: EthpqResearchPanelProps) {
  const [tab, setTab] = useState<Tab>("overview");

  if (!data.ok) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        Could not load ethpq research data: {data.error}
      </div>
    );
  }

  const { stats, contributors, allResults, activity, tracks, bounty } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
              tab === t
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] hover:opacity-85"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab stats={stats} bounty={bounty} tracks={tracks} />}
      {tab === "tracks" && <TracksTab tracks={tracks} />}
      {tab === "contributors" && <ContributorsTab contributors={contributors} />}
      {tab === "proofs" && <ProofsTab results={allResults} />}
      {tab === "activity" && <ActivityTab activity={activity} />}
      {tab === "bounties" && <BountiesTab bounty={bounty} />}

      <p className="text-xs text-[var(--text-muted)]">
        Mirrored from{" "}
        <a href="https://ethpq.org/" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline">
          ethpq.org
        </a>{" "}
        and{" "}
        <a href="https://pnp.fun/ethereum-pq/" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline">
          pnp.fun/ethereum-pq
        </a>
        . See the full{" "}
        <Link href="/ethpq" className="text-[var(--accent)] hover:underline">
          research hub
        </Link>{" "}
        for dedicated pages.
      </p>
    </div>
  );
}

function OverviewTab({ stats, bounty, tracks }: { stats: EthpqData["stats"]; bounty: EthpqData["bounty"]; tracks: EthpqTrack[] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label="Researchers" value={stats.contributors} />
        <StatBox label="Credited proofs" value={stats.proofs} />
        <StatBox label="Submissions" value={stats.submissions} />
        <StatBox label="Bounty pool" value={formatUsd(stats.bountyPoolUsd)} />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label="Complete" value={stats.complete} />
        <StatBox label="Pending review" value={stats.pending} />
        <StatBox label="Formal proofs" value={stats.formal} />
        <StatBox label="Tracks" value={tracks.length} />
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <h3 className="mb-2 text-lg font-semibold">Ethereum post-quantum research</h3>
        <p className="text-sm text-[var(--text-muted)]">
          ethpq.org coordinates open research on Ethereum&apos;s migration to post-quantum cryptography. Proofs are
          checked in Lean, judged by a GenLayer validator jury, and credited onchain. The scorecard below links this
          research progress to the chains that depend on it.
        </p>
        {bounty && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active program</p>
              <p className="text-sm text-[var(--text)]">{bounty.title}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Operated by</p>
              <p className="text-sm text-[var(--text)]">{bounty.operator}</p>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">Track breakdown</h3>
          <Link href={`${ETHPQ_BASE}/leaderboard`} className="text-xs text-[var(--accent)] hover:underline">
            View leaderboard →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {tracks.map((t) => (
            <Link
              key={t.slug}
              href={TRACK_URLS[t.slug] ?? `${ETHPQ_BASE}/tracks/${t.slug}`}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 transition hover:border-[var(--accent)]"
            >
              <p className="text-sm font-semibold capitalize">{t.label}</p>
              <div className="mt-2 flex gap-4 text-xs text-[var(--text-muted)]">
                <span>{t.submissions} submissions</span>
                <span>{t.creditedProofs} credited</span>
                <span>{t.researchers} researchers</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function TracksTab({ tracks }: { tracks: EthpqTrack[] }) {
  if (tracks.length === 0) return <Empty>No track data available.</Empty>;
  return (
    <div className="space-y-4">
      {tracks.map((t) => (
        <div key={t.slug} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold capitalize">{t.label}</h3>
              <p className="text-xs text-[var(--text-muted)]">{t.slug}</p>
            </div>
            <Link
              href={TRACK_URLS[t.slug] ?? `${ETHPQ_BASE}/tracks/${t.slug}`}
              className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Open track →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <StatBoxSmall label="Submissions" value={t.submissions} />
            <StatBoxSmall label="Credited proofs" value={t.creditedProofs} />
            <StatBoxSmall label="Researchers" value={t.researchers} />
          </div>
          {t.ledger && (
            <p className="mt-3 truncate text-xs text-[var(--text-muted)]">
              Ledger: <span className="font-mono">{t.ledger}</span>
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function ContributorsTab({ contributors }: { contributors: EthpqContributor[] }) {
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const tracks = useMemo(
    () => Array.from(new Set(contributors.flatMap((c) => c.tracks))).sort(),
    [contributors]
  );
  const filtered = useMemo(() => {
    if (trackFilter === "all") return contributors;
    return contributors.filter((c) => c.tracks.includes(trackFilter));
  }, [contributors, trackFilter]);

  if (contributors.length === 0) return <Empty>No contributor data available.</Empty>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <FilterPill active={trackFilter === "all"} onClick={() => setTrackFilter("all")}>
          All tracks
        </FilterPill>
        {tracks.map((t) => (
          <FilterPill key={t} active={trackFilter === t} onClick={() => setTrackFilter(t)}>
            {t}
          </FilterPill>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {filtered.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
          >
            <Image
              src={githubAvatar(c.login, 64)}
              alt={c.login}
              width={48}
              height={48}
              unoptimized
              className="h-12 w-12 rounded-full border border-[var(--border)] bg-[var(--bg)]"
            />
            <div className="min-w-0 flex-1">
              <a
                href={`https://github.com/${c.login}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                {c.login}
              </a>
              <p className="text-xs text-[var(--text-muted)]">Rank #{c.rank} · {c.count} credited</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {c.tracks.map((t) => (
                  <span key={t} className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProofsTab({ results }: { results: EthpqResult[] }) {
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const tracks = useMemo(() => Array.from(new Set(results.map((r) => r.track))).sort(), [results]);
  const filtered = useMemo(() => {
    return results.filter((r) => {
      const matchesTrack = trackFilter === "all" || r.track === trackFilter;
      const q = query.toLowerCase();
      const matchesQuery =
        q === "" || r.title.toLowerCase().includes(q) || r.login.toLowerCase().includes(q) || r.track.toLowerCase().includes(q);
      return matchesTrack && matchesQuery;
    });
  }, [results, trackFilter, query]);

  if (results.length === 0) return <Empty>No proof data available.</Empty>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <FilterPill active={trackFilter === "all"} onClick={() => setTrackFilter("all")}>
            All tracks
          </FilterPill>
          {tracks.map((t) => (
            <FilterPill key={t} active={trackFilter === t} onClick={() => setTrackFilter(t)}>
              {t}
            </FilterPill>
          ))}
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search proofs…"
          className="rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
        />
      </div>

      <p className="text-xs text-[var(--text-muted)]">Showing {filtered.length} of {results.length} results</p>

      <div className="space-y-3">
        {filtered.map((r) => (
          <div
            key={r.id}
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
              <span className="ml-auto text-xs text-[var(--text-muted)]">{formatDate(r.submittedAt)}</span>
            </div>
            <Link
              href={contributionUrl(r.trackSlug, r.id)}
              className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
            >
              {r.title}
            </Link>
            {getContributionGithubUrl(r.trackSlug, r.id) && (
              <a
                href={getContributionGithubUrl(r.trackSlug, r.id)!}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 text-xs text-[var(--accent)] hover:underline"
              >
                GitHub →
              </a>
            )}
            <div className="mt-2 flex items-center gap-2">
              <Image
                src={githubAvatar(r.login, 24)}
                alt={r.login}
                width={20}
                height={20}
                unoptimized
                className="h-5 w-5 rounded-full"
              />
              <a
                href={`https://github.com/${r.login}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[var(--accent)] hover:underline"
              >
                {r.login}
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ActivityTab({ activity }: { activity: EthpqActivityRow[] }) {
  if (activity.length === 0) return <Empty>No activity data available.</Empty>;
  return (
    <div className="space-y-3">
      {activity.slice(0, 30).map((row) => (
        <div
          key={row.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4"
        >
          <div>
            <Link
              href={contributionUrl(row.trackSlug, row.id)}
              className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
            >
              {row.id}
            </Link>
            {getContributionGithubUrl(row.trackSlug, row.id) && (
              <a
                href={getContributionGithubUrl(row.trackSlug, row.id)!}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 text-xs text-[var(--accent)] hover:underline"
              >
                GitHub →
              </a>
            )}
            <p className="text-xs text-[var(--text-muted)]">
              {row.track} · author {row.author}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {row.creditedProof && (
              <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                credited
              </span>
            )}
            {row.final && (
              <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
                final
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function BountiesTab({ bounty }: { bounty: EthpqBounty | null }) {
  if (!bounty) return <Empty>No bounty data available.</Empty>;
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">Active program</p>
        <h3 className="mt-1 text-lg font-semibold">{bounty.title}</h3>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Operated by {bounty.operator} ({bounty.organization})
        </p>
        <p className="mt-3 text-3xl font-bold text-[var(--accent)]">{formatUsd(bounty.totalReferencePoolUsd)}</p>
        <a
          href={bounty.initiativeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block text-sm text-[var(--accent)] hover:underline"
        >
          Visit program page →
        </a>
      </div>

      <div className="space-y-3">
        {bounty.challenges.map((ch) => (
          <div key={ch.key} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">
                  Challenge {ch.number}
                </p>
                <h4 className="mt-1 font-semibold">{ch.title}</h4>
              </div>
              <p className="text-xl font-bold text-[var(--accent)]">{formatUsd(ch.amountUsd)}</p>
            </div>
            {ch.repositories.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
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
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
          <h4 className="mb-3 text-sm font-semibold">Co-sponsorship tiers</h4>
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

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <h4 className="mb-3 text-sm font-semibold">Settlement mechanics</h4>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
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

function StatBoxSmall({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-center">
      <span className="block font-mono text-xl font-bold text-[var(--accent)]">{value}</span>
      <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">{label}</span>
    </div>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
          : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] hover:opacity-85"
      }`}
    >
      {children}
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8 text-center text-sm text-[var(--text-muted)]">
      {children}
    </p>
  );
}
