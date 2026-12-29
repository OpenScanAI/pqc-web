import { describe, expect, it } from "vitest";
import { aggregateStats } from "@/lib/stats";
import type { StoredScan } from "@/lib/history";

const scan = (target: string, at: string, grade: string, group?: string, kind?: "rpc"): StoredScan =>
  ({ id: target + at, kind, target, scannedAt: at, grade, score: 0, label: "", group, data: {} });

describe("aggregateStats", () => {
  it("counts one latest scan per host per day, PQ share and grades; skips rpc", () => {
    const scans = [
      scan("a.com", "2026-01-01T10:00:00Z", "A", "X25519MLKEM768"),
      scan("a.com", "2026-01-01T09:00:00Z", "C", "X25519"), // older, ignored
      scan("b.com", "2026-01-01T10:00:00Z", "C", "X25519"),
      scan("rpc.io", "2026-01-01T10:00:00Z", "A", undefined, "rpc"),
    ];
    const [d] = aggregateStats(scans, 2);
    expect(d).toEqual({ date: "2026-01-01", total: 2, pq: 1, grades: { A: 1, C: 1 } });
  });
  it("suppresses days below the threshold", () => {
    expect(aggregateStats([scan("a.com", "2026-01-01T10:00:00Z", "A")])).toEqual([]);
  });
});
