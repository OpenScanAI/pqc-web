// Aggregate adoption statistics from stored scans. Counts only: no host names
// leave this module, and days with fewer than MIN_COUNT hosts are suppressed.
import { isPq } from "./scan";
import type { StoredScan } from "./history";

export const MIN_COUNT = 5;

export interface DayStats {
  date: string; // YYYY-MM-DD (UTC)
  total: number;
  pq: number;
  grades: Record<string, number>;
}

export function aggregateStats(scans: StoredScan[], minCount = MIN_COUNT): DayStats[] {
  // One data point per host per day: the latest scan wins (input is newest first).
  const seen = new Set<string>();
  const days = new Map<string, DayStats>();
  for (const s of scans) {
    if (s.kind === "rpc") continue;
    const date = s.scannedAt.slice(0, 10);
    const key = `${date}|${s.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const d = days.get(date) ?? { date, total: 0, pq: 0, grades: {} };
    d.total++;
    if (isPq(s.group)) d.pq++;
    d.grades[s.grade] = (d.grades[s.grade] ?? 0) + 1;
    days.set(date, d);
  }
  return [...days.values()].filter((d) => d.total >= minCount).sort((a, b) => a.date.localeCompare(b.date));
}
