// Scoring rubric for TLS readiness. Documented on /developers.
// Each check has a weight; checks the scan could not measure are dropped and
// the remaining weights are rescaled to 100, so every breakdown sums to the
// score. Grade letters are rule-based in assess.ts (the "caps"); the rubric
// explains the score and assigns a readiness level.
import type { ScanResult } from "./scan";
import { isPq } from "./scan";

export interface BreakdownRow {
  check: string;
  points: number;
  max: number;
  note?: string;
}

export type ReadinessLevel = "L0" | "L1" | "L2" | "L3" | "L4";

export const LEVEL_NAMES: Record<ReadinessLevel, string> = {
  L0: "Not assessed (endpoint did not answer)",
  L1: "Legacy: old TLS accepted or TLS 1.3 missing",
  L2: "Modern TLS, classical key exchange only",
  L3: "Hybrid PQ key exchange supported, not the default",
  L4: "Hybrid PQ key exchange by default, legacy TLS off",
};

/** Weights sum to 100 when everything is measured. */
const WEIGHTS = { kex: 40, tls13: 30, tls10: 15, tls11: 15 } as const;

export function scoreScan(scan: ScanResult): { score: number; breakdown: BreakdownRow[] } {
  const v = scan.versions;
  const defaultPq = isPq(scan.handshake.group);
  const serverPq = scan.hybridOnly.ok || defaultPq;
  const radar = scan.source === "radar";
  // fraction earned, or undefined when not measured
  const frac = (s: string, good: string) => (s === "accepted" || s === "rejected" ? (s === good ? 1 : 0) : undefined);

  const rows: Array<{ check: string; w: number; f: number | undefined; note?: string }> = [
    {
      check: "Hybrid post-quantum key exchange",
      w: WEIGHTS.kex,
      f: defaultPq ? 1 : serverPq ? 0.5 : 0,
      note: defaultPq ? `default group ${scan.handshake.group}` : serverPq ? "supported, not default" : "classical only",
    },
  ];
  if (!radar) {
    rows.push(
      { check: "TLS 1.3 accepted", w: WEIGHTS.tls13, f: frac(v["TLS 1.3"].status, "accepted") },
      { check: "TLS 1.0 rejected", w: WEIGHTS.tls10, f: frac(v["TLS 1.0"].status, "rejected") },
      { check: "TLS 1.1 rejected", w: WEIGHTS.tls11, f: frac(v["TLS 1.1"].status, "rejected") }
    );
  }
  const measured = rows.filter((r) => r.f !== undefined);
  const total = measured.reduce((n, r) => n + r.w, 0);
  const breakdown: BreakdownRow[] = [];
  let used = 0;
  measured.forEach((r, i) => {
    // Rescale to 100; the first row absorbs rounding so max sums to exactly 100.
    const max = i === 0 ? 0 : Math.floor((r.w * 100) / total);
    used += max;
    breakdown.push({ check: r.check, points: 0, max, note: r.note });
  });
  if (breakdown.length) breakdown[0].max = 100 - used;
  measured.forEach((r, i) => (breakdown[i].points = Math.round((r.f as number) * breakdown[i].max)));
  for (const r of rows.filter((r) => r.f === undefined)) {
    breakdown.push({ check: r.check, points: 0, max: 0, note: "not measured" });
  }
  return { score: breakdown.reduce((n, r) => n + r.points, 0), breakdown };
}

export function levelFor(grade: "A" | "B" | "C" | "UNKNOWN", serverPq: boolean): ReadinessLevel {
  if (grade === "UNKNOWN") return "L0";
  if (grade === "A") return "L4";
  if (grade === "B") return serverPq ? "L3" : "L2";
  return "L1";
}
