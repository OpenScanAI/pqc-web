import Link from "next/link";
import { getContributionGithubUrl } from "@/lib/ethpq";
import type { EthpqResult } from "@/lib/ethpq";

interface EthpqProofCardProps {
  result: EthpqResult;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function EthpqProofCard({ result }: EthpqProofCardProps) {
  const githubUrl = getContributionGithubUrl(result.trackSlug, result.id);
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:bg-[var(--bg)]">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
          {result.track}
        </span>
        {result.formal && (
          <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            formal
          </span>
        )}
        <span className="ml-auto text-xs text-[var(--text-muted)]">{formatDate(result.submittedAt)}</span>
      </div>
      <Link
        href={`/ethpq/contributions/${result.trackSlug}/${result.id}`}
        className="text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline"
      >
        {result.title}
      </Link>
      {githubUrl && (
        <a
          href={githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-2 text-xs text-[var(--accent)] hover:underline"
        >
          GitHub →
        </a>
      )}
      <p className="mt-1 text-xs text-[var(--text-muted)]">by {result.login}</p>
    </div>
  );
}
