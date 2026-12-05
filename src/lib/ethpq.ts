export interface EthpqContributor {
  id: string;
  login: string;
  rank: number;
  count: number;
  tracks: string[];
}

export interface EthpqResult {
  id: string;
  title: string;
  track: string;
  login: string;
  formal: boolean;
  submittedAt: string;
}

export interface EthpqBountyChallenge {
  key: string;
  amountUsd: number;
}

export interface EthpqBounty {
  title: string;
  operator: string;
  totalReferencePoolUsd: number;
  challenges: EthpqBountyChallenge[];
}

export interface EthpqStats {
  contributors: number;
  proofs: number;
  submissions: number;
  bountyPoolUsd: number;
}

export interface EthpqData {
  ok: boolean;
  stats: EthpqStats;
  contributors: EthpqContributor[];
  recentResults: EthpqResult[];
  bounty: EthpqBounty | null;
  error?: string;
}

const ACTIVITY_URL = "https://pnp.fun/ethereum-pq/activity.json";
const PROGRESS_URL = "https://pnp.fun/ethereum-pq/progress.json";
const BOUNTIES_URL = "https://pnp.fun/ethereum-pq/bounties.json";

function formatTrack(track: string): string {
  return track.replace(/-/g, " ");
}

function parseBountyChallenges(allocations?: Record<string, number>): EthpqBountyChallenge[] {
  if (!allocations) return [];
  return Object.entries(allocations).map(([key, amountUsd]) => ({
    key,
    amountUsd: typeof amountUsd === "number" ? amountUsd : 0,
  }));
}

export async function getEthpqData(): Promise<EthpqData> {
  try {
    const [activityRes, progressRes, bountiesRes] = await Promise.all([
      fetch(ACTIVITY_URL, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(PROGRESS_URL, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(BOUNTIES_URL, { next: { revalidate: 3600 } }).catch(() => null),
    ]);

    if (!activityRes || !progressRes || !bountiesRes) {
      throw new Error("One or more ethpq endpoints failed.");
    }

    const [activity, progress, bounties] = (await Promise.all([
      activityRes.json(),
      progressRes.json(),
      bountiesRes.json(),
    ])) as [unknown, unknown, unknown];

    const activityRows =
      activity && typeof activity === "object" && "tracks" in activity
        ? (Object.values(activity.tracks as Record<string, { rows?: unknown[] }>) as { rows?: unknown[] }[])
            .flatMap((t) => t.rows ?? [])
        : [];

    const authorIds = new Set<string>();
    activityRows.forEach((row: unknown) => {
      if (row && typeof row === "object" && "author" in row) {
        authorIds.add(String((row as { author: string }).author));
      }
    });

    const leaders =
      progress && typeof progress === "object" && "leaders" in progress
        ? (progress.leaders as Array<{ id: string; login: string; rank: number; count: number; tracks: string[] }>)
        : [];

    const contributors: EthpqContributor[] = leaders
      .sort((a, b) => a.rank - b.rank)
      .map((l) => ({
        id: String(l.id),
        login: String(l.login),
        rank: Number(l.rank),
        count: Number(l.count),
        tracks: Array.isArray(l.tracks) ? l.tracks.map(formatTrack) : [],
      }));

    const results =
      progress && typeof progress === "object" && "results" in progress
        ? (progress.results as Array<{
            id: string;
            title: string;
            track: string;
            login: string;
            formal: boolean;
            submittedAt: string;
          }>)
        : [];

    const recentResults: EthpqResult[] = results
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .slice(0, 6)
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        track: formatTrack(String(r.track)),
        login: String(r.login),
        formal: Boolean(r.formal),
        submittedAt: String(r.submittedAt),
      }));

    const season0 =
      progress && typeof progress === "object" && "season0" in progress
        ? (progress.season0 as { submissions?: number; proofs?: number })
        : { submissions: 0, proofs: 0 };

    const bounty =
      bounties && typeof bounties === "object"
        ? (bounties as {
            title?: string;
            operator?: { handle?: string };
            referencePoolSummary?: {
              totalReferencePoolUsd?: number;
              challengeAllocationsUsd?: Record<string, number>;
            };
          })
        : null;

    const bountyData: EthpqBounty | null = bounty
      ? {
          title: bounty.title ?? "Ethereum Post-Quantum Bounty Program",
          operator: bounty.operator?.handle ?? "pnp.fun",
          totalReferencePoolUsd: bounty.referencePoolSummary?.totalReferencePoolUsd ?? 0,
          challenges: parseBountyChallenges(bounty.referencePoolSummary?.challengeAllocationsUsd),
        }
      : null;

    const stats: EthpqStats = {
      contributors: authorIds.size || contributors.length,
      proofs: season0.proofs ?? 0,
      submissions: season0.submissions ?? 0,
      bountyPoolUsd: bountyData?.totalReferencePoolUsd ?? 0,
    };

    return { ok: true, stats, contributors, recentResults, bounty: bountyData };
  } catch (err) {
    return {
      ok: false,
      stats: { contributors: 0, proofs: 0, submissions: 0, bountyPoolUsd: 0 },
      contributors: [],
      recentResults: [],
      bounty: null,
      error: err instanceof Error ? err.message : "Failed to load ethpq data.",
    };
  }
}
