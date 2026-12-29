"use client";

import { useEffect, useState } from "react";

interface Day { date: string; total: number; pq: number; grades: Record<string, number> }

export default function AdoptionStats() {
  const [days, setDays] = useState<Day[] | null>(null);
  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then((d) => setDays(d.days ?? [])).catch(() => setDays([]));
  }, []);

  return (
    <section className="mx-auto max-w-[1100px] px-6 py-12" aria-labelledby="adoption-h">
      <h2 id="adoption-h" className="mb-2 text-2xl font-semibold">Post-quantum adoption in scanned hosts</h2>
      <p className="mb-6 text-sm text-[var(--text-muted)]">
        Share of scanned hosts that negotiate a post-quantum key exchange, per day. Aggregates only; days with fewer than 5 hosts are hidden.
      </p>
      {days === null ? (
        <p className="text-sm text-[var(--text-muted)]">Loading...</p>
      ) : days.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">Not enough scans yet to publish statistics.</p>
      ) : (
        <ul className="space-y-2">
          {days.map((d) => {
            const pct = Math.round((d.pq / d.total) * 100);
            return (
              <li key={d.date} className="flex items-center gap-3 text-sm">
                <span className="w-24 font-mono text-[var(--text-muted)]">{d.date}</span>
                <div className="h-3 flex-1 rounded-full bg-[var(--bg-elevated)]" role="img" aria-label={`${pct}% post-quantum`}>
                  <div className="h-3 rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-32 text-right font-mono">{pct}% of {d.total}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
