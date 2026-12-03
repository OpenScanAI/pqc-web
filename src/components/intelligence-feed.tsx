"use client";

import { useMemo, useState } from "react";
import { INTEL_ENTRIES, INTEL_CATEGORIES, type IntelCategory } from "@/lib/intelligence";

const IMPORTANCE_STYLE: Record<string, string> = {
  Critical: "border-red-400/40 text-red-300",
  High: "border-amber-400/40 text-amber-300",
  Medium: "border-slate-400/40 text-slate-300",
};

export default function IntelligenceFeed() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IntelCategory | "All">("All");

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INTEL_ENTRIES.filter((entry) => {
      if (category !== "All" && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.affected.some((a) => a.toLowerCase().includes(q)) ||
        entry.source.toLowerCase().includes(q)
      );
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [query, category]);

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        PQC intelligence
      </p>
      <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
        Signals worth watching
      </h1>
      <p className="mb-10 max-w-[60ch] text-[var(--text-muted)]">
        Standards, advisories and ecosystem moves that affect post-quantum readiness.
        Every entry links to its original source; summaries are analyst notes, clearly separated from source material.
      </p>

      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-center">
        <label htmlFor="intel-search" className="sr-only">Search intelligence</label>
        <input
          id="intel-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, summary, technology or source..."
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
        />
      </div>

      <div className="mb-10 flex flex-wrap gap-2">
        {(["All", ...INTEL_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full border px-4 py-1.5 text-sm transition ${
              category === cat
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-16 text-center">
          <p className="font-mono text-sm text-[var(--text-muted)]">No entries match.</p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Try a different search or clear the category filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <article
              key={entry.id}
              className="lift rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${IMPORTANCE_STYLE[entry.importance]}`}>
                  {entry.importance}
                </span>
                <span className="font-mono text-xs text-[var(--text-muted)]">{entry.date}</span>
                <span className="rounded-full border border-[var(--border)] px-3 py-0.5 text-xs text-[var(--text-muted)]">
                  {entry.category}
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold tracking-[-0.01em]">{entry.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{entry.summary}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                <span className="font-mono uppercase tracking-[0.15em]">Source</span>
                <a
                  href={entry.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] hover:underline"
                >
                  {entry.source}
                </a>
                <span className="text-[var(--border)]">|</span>
                <span>Affects: {entry.affected.join(", ")}</span>
                <span className="text-[var(--border)]">|</span>
                <span className="italic">Summary is analyst commentary, not source text.</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
