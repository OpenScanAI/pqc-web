"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getContributionGithubUrl } from "@/lib/ethpq";
import type { EthpqData, EthpqContributor, EthpqTrack, EthpqActivityRow, EthpqProofRecord } from "@/lib/ethpq";

interface EthpqResearchPanelProps {
  data: EthpqData;
}

type Tab = "overview" | "tracks" | "contributors" | "proofs" | "activity";

const TAB_LABELS: Record<Tab, string> = {
  overview: "Overview",
  tracks: "Tracks",
  contributors: "Contributors",
  proofs: "Proofs",
  activity: "Activity",
};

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

  const { stats, contributors, activity, tracks, proofs } = data;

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

      {tab === "overview" && <OverviewTab stats={stats} tracks={tracks} />}
      {tab === "tracks" && <TracksTab tracks={tracks} />}
      {tab === "contributors" && <ContributorsTab contributors={contributors} />}
      {tab === "proofs" && <ProofsTab proofs={proofs} tracks={tracks} />}
      {tab === "activity" && <ActivityTab activity={activity} />}
    </div>
  );
}

function OverviewTab({ stats, tracks }: { stats: EthpqData["stats"]; tracks: EthpqTrack[] }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label="Researchers" value={stats.contributors} />
        <StatBox label="Credited proofs" value={stats.proofs} />
        <StatBox label="Submissions" value={stats.submissions} />
        <StatBox label="Complete" value={stats.complete} />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label="Pending review" value={stats.pending} />
        <StatBox label="Formal proofs" value={stats.formal} />
        <StatBox label="Tracks" value={tracks.length} />
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
        <h3 className="mb-2 text-lg font-semibold">XDC post-quantum research</h3>
        <p className="text-sm text-[var(--text-muted)]">
          The XDC research team coordinates open research on XDC&apos;s migration to post-quantum cryptography. Proofs are
          checked in Lean, judged by a GenLayer validator jury, and credited onchain. The scorecard below links this
          research progress to the chains that depend on it.
        </p>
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

type ProofStatus = "credited" | "final" | "pending";

function proofStatus(p: EthpqProofRecord): ProofStatus {
  if (p.creditedProof) return "credited";
  if (p.final) return "final";
  return "pending";
}

const PROOF_STATUS_FILTERS: { value: ProofStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "credited", label: "Credited onchain" },
  { value: "final", label: "Final · not credited" },
  { value: "pending", label: "Pending review" },
];

const PROOF_RENDER_LIMIT = 100;

function ProofStatusBadge({ status }: { status: ProofStatus }) {
  if (status === "credited") {
    return (
      <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
        credited onchain
      </span>
    );
  }
  if (status === "final") {
    return (
      <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
        final · not credited
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
      pending review
    </span>
  );
}

function ProofsTab({ proofs, tracks }: { proofs: EthpqProofRecord[]; tracks: EthpqTrack[] }) {
  const [trackFilter, setTrackFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<ProofStatus | "all">("all");
  const [query, setQuery] = useState("");

  const trackSlugs = useMemo(() => Array.from(new Set(proofs.map((p) => p.trackSlug))).sort(), [proofs]);
  const filtered = useMemo(() => {
    return proofs.filter((p) => {
      if (trackFilter !== "all" && p.trackSlug !== trackFilter) return false;
      if (statusFilter !== "all" && proofStatus(p) !== statusFilter) return false;
      const q = query.toLowerCase();
      if (q === "") return true;
      return (
        p.id.toLowerCase().includes(q) ||
        (p.title ?? "").toLowerCase().includes(q) ||
        (p.login ?? "").toLowerCase().includes(q) ||
        p.track.toLowerCase().includes(q)
      );
    });
  }, [proofs, trackFilter, statusFilter, query]);
  const visible = filtered.slice(0, PROOF_RENDER_LIMIT);

  if (proofs.length === 0) return <Empty>No proof data available.</Empty>;

  const selectedTrack = trackFilter === "all" ? undefined : tracks.find((t) => t.slug === trackFilter);

  return (
    <div className="space-y-4">
      <p className="text-xs text-[var(--text-muted)]">
        Research submissions judged by the GenLayer validator jury. &quot;Credited onchain&quot; means the submission
        was credited as a proof on the track&apos;s public ledger; it is not a claim of independent cryptographic
        re-verification by this site.
      </p>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <FilterPill active={trackFilter === "all"} onClick={() => setTrackFilter("all")}>
            All tracks
          </FilterPill>
          {trackSlugs.map((slug) => (
            <FilterPill key={slug} active={trackFilter === slug} onClick={() => setTrackFilter(slug)}>
              {formatTrackLabel(slug, tracks)}
            </FilterPill>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {PROOF_STATUS_FILTERS.map((s) => (
              <FilterPill key={s.value} active={statusFilter === s.value} onClick={() => setStatusFilter(s.value)}>
                {s.label}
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
      </div>

      {selectedTrack?.ledger && (
        <p className="truncate text-xs text-[var(--text-muted)]">
          Onchain ledger: <span className="font-mono">{selectedTrack.ledger}</span>
          {selectedTrack.policy && (
            <>
              {" "}· policy <span className="font-mono">{selectedTrack.policy}</span>
            </>
          )}
        </p>
      )}

      <p className="text-xs text-[var(--text-muted)]">
        Showing {visible.length} of {filtered.length} proofs ({proofs.length} total)
      </p>

      {visible.length === 0 ? (
        <Empty>No proofs match the current filters.</Empty>
      ) : (
        <div className="space-y-3">
          {visible.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
                  {p.track}
                </span>
                <ProofStatusBadge status={proofStatus(p)} />
                {p.prNumber > 0 && (
                  <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-xs text-[var(--text-muted)]">
                    PR #{p.prNumber}
                  </span>
                )}
                {p.mergedAt && (
                  <span className="ml-auto text-xs text-[var(--text-muted)]">{formatDate(p.mergedAt)}</span>
                )}
              </div>
              <Link
                href={contributionUrl(p.trackSlug, p.id)}
                className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
              >
                {p.title ?? p.id}
              </Link>
              {getContributionGithubUrl(p.trackSlug, p.id) && (
                <a
                  href={getContributionGithubUrl(p.trackSlug, p.id)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 text-xs text-[var(--accent)] hover:underline"
                >
                  GitHub →
                </a>
              )}
              {p.login && (
                <div className="mt-2 flex items-center gap-2">
                  <Image
                    src={githubAvatar(p.login, 24)}
                    alt={p.login}
                    width={20}
                    height={20}
                    unoptimized
                    className="h-5 w-5 rounded-full"
                  />
                  <a
                    href={`https://github.com/${p.login}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[var(--accent)] hover:underline"
                  >
                    {p.login}
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatTrackLabel(slug: string, tracks: EthpqTrack[]): string {
  return tracks.find((t) => t.slug === slug)?.label ?? slug.replace(/-/g, " ");
}

function ActivityTab({ activity }: { activity: EthpqActivityRow[] }) {
  const sampled = useMemo(() => {
    const byTrack = new Map<string, EthpqActivityRow[]>();
    activity.forEach((row) => {
      const list = byTrack.get(row.trackSlug) ?? [];
      list.push(row);
      byTrack.set(row.trackSlug, list);
    });
    const perTrack = Math.max(1, Math.ceil(30 / Math.max(1, byTrack.size)));
    return [...byTrack.values()].flatMap((rows) => rows.slice(0, perTrack));
  }, [activity]);
  if (activity.length === 0) return <Empty>No activity data available.</Empty>;
  return (
    <div className="space-y-3">
      {sampled.map((row) => (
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
