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
  trackSlug: string;
  login: string;
  formal: boolean;
  submittedAt: string;
}

export interface EthpqActivityRow {
  id: string;
  track: string;
  trackSlug: string;
  author: string;
  creditedProof: boolean;
  final: boolean;
  season0: boolean;
}

export interface EthpqTrack {
  slug: string;
  label: string;
  ledger?: string;
  policy?: string;
  submissions: number;
  creditedProofs: number;
  researchers: number;
}

export interface EthpqStats {
  contributors: number;
  proofs: number;
  submissions: number;
  complete: number;
  pending: number;
  formal: number;
}

export interface EthpqData {
  ok: boolean;
  stats: EthpqStats;
  contributors: EthpqContributor[];
  recentResults: EthpqResult[];
  allResults: EthpqResult[];
  activity: EthpqActivityRow[];
  tracks: EthpqTrack[];
  error?: string;
}

const ACTIVITY_URL = "https://pnp.fun/ethereum-pq/activity.json";
const PROGRESS_URL = "https://pnp.fun/ethereum-pq/progress.json";

export const ETHPQ_TRACK_REPOS: Record<string, string> = {
  "post-quantum-signatures": "MuncleUscles/post-quantum-signatures",
  "keccak-proving": "MuncleUscles/keccak-proving",
  "pq-evm-blueprints": "MuncleUscles/pq-evm-blueprints",
  "verified-ethereum": "MuncleUscles/verified-ethereum",
};

export function getContributionGithubUrl(trackSlug: string, id: string): string | null {
  const repo = ETHPQ_TRACK_REPOS[trackSlug];
  if (!repo) return null;
  const match = id.match(/^pr-(\d+)/);
  if (!match) return null;
  return `https://github.com/${repo}/pull/${match[1]}`;
}

function formatTrack(track: string): string {
  return track.replace(/-/g, " ");
}

export async function getEthpqData(): Promise<EthpqData> {
  try {
    const [activityRes, progressRes] = await Promise.all([
      fetch(ACTIVITY_URL, { next: { revalidate: 3600 } }).catch(() => null),
      fetch(PROGRESS_URL, { next: { revalidate: 3600 } }).catch(() => null),
    ]);

    if (!activityRes || !progressRes) {
      throw new Error("One or more ethpq endpoints failed.");
    }

    const [activity, progress] = (await Promise.all([activityRes.json(), progressRes.json()])) as [unknown, unknown];

    const activityTracks =
      activity && typeof activity === "object" && "tracks" in activity
        ? (activity.tracks as Record<string, { ledger?: string; policy?: string; rows?: unknown[] }>)
        : {};

    const activityRows: EthpqActivityRow[] = Object.entries(activityTracks).flatMap(([slug, track]) => {
      const rows = Array.isArray(track.rows) ? track.rows : [];
      return rows.map((row: unknown) => ({
        id: row && typeof row === "object" && "id" in row ? String((row as { id: string }).id) : "",
        track: formatTrack(slug),
        trackSlug: slug,
        author: row && typeof row === "object" && "author" in row ? String((row as { author: string }).author) : "",
        creditedProof: row && typeof row === "object" && "creditedProof" in row ? Boolean((row as { creditedProof: boolean }).creditedProof) : false,
        final: row && typeof row === "object" && "final" in row ? Boolean((row as { final: boolean }).final) : false,
        season0: row && typeof row === "object" && "season0" in row ? Boolean((row as { season0: boolean }).season0) : false,
      }));
    });

    const authorIds = new Set<string>();
    activityRows.forEach((row) => authorIds.add(row.author));

    const tracks: EthpqTrack[] = Object.entries(activityTracks).map(([slug, track]) => {
      const rows = activityRows.filter((r) => r.trackSlug === slug);
      const researchers = new Set(rows.map((r) => r.author));
      return {
        slug,
        label: formatTrack(slug),
        ledger: track.ledger,
        policy: track.policy,
        submissions: rows.length,
        creditedProofs: rows.filter((r) => r.creditedProof).length,
        researchers: researchers.size,
      };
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

    const allResults: EthpqResult[] = results
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        track: formatTrack(String(r.track)),
        trackSlug: String(r.track),
        login: String(r.login),
        formal: Boolean(r.formal),
        submittedAt: String(r.submittedAt),
      }));

    const recentResults = allResults.slice(0, 6);

    const season0 =
      progress && typeof progress === "object" && "season0" in progress
        ? (progress.season0 as { submissions?: number; proofs?: number })
        : { submissions: 0, proofs: 0 };

    const complete =
      progress && typeof progress === "object" && "complete" in progress ? Number((progress as { complete?: number }).complete) : 0;
    const pending =
      progress && typeof progress === "object" && "pending" in progress ? Number((progress as { pending?: number }).pending) : 0;

    const stats: EthpqStats = {
      contributors: authorIds.size || contributors.length,
      proofs: season0.proofs ?? 0,
      submissions: season0.submissions ?? 0,
      complete,
      pending,
      formal: allResults.filter((r) => r.formal).length,
    };

    return { ok: true, stats, contributors, recentResults, allResults, activity: activityRows.slice(0, 50), tracks };
  } catch (err) {
    return {
      ok: false,
      stats: { contributors: 0, proofs: 0, submissions: 0, complete: 0, pending: 0, formal: 0 },
      contributors: [],
      recentResults: [],
      allResults: [],
      activity: [],
      tracks: [],
      error: err instanceof Error ? err.message : "Failed to load ethpq data.",
    };
  }
}
