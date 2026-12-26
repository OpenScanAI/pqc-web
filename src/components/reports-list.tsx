"use client";

import { useEffect, useState } from "react";

interface ScanRow {
  id: string;
  kind?: "rpc";
  target: string;
  scannedAt: string;
  grade: string;
  score: number;
  label: string;
  group?: string;
  certSig?: string;
  edge?: string;
}

const GRADE_STYLE: Record<string, string> = {
  A: "border-teal-400/40 text-teal-300",
  B: "border-amber-400/40 text-amber-300",
  C: "border-red-400/40 text-red-300",
  UNKNOWN: "border-slate-400/40 text-slate-300",
};

export default function ReportsList() {
  const [rows, setRows] = useState<ScanRow[] | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/history")
      .then((res) => res.json())
      .then((data) => {
        if (data.ok) setRows(data.scans);
        else setError(data.error ?? "Failed to load reports.");
      })
      .catch(() => setError("Failed to load reports."));
  }, []);

  const filtered = rows?.filter((r) =>
    filter ? r.target.toLowerCase().includes(filter.toLowerCase()) : true
  );

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        Reports
      </p>
      <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
        Scan history
      </h1>
      <p className="mb-10 max-w-[60ch] text-[var(--text-muted)]">
        Every assessment run on this deployment, newest first. Filter by target.
      </p>

      <label htmlFor="report-filter" className="sr-only">Filter by target</label>
      <input
        id="report-filter"
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by target..."
        className="mb-8 w-full max-w-[480px] rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
      />

      {error && (
        <p className="rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-4 text-sm text-red-300">
          {error}
        </p>
      )}

      {rows === null && !error && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]" />
          ))}
        </div>
      )}

      {rows !== null && filtered && filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-16 text-center">
          <p className="font-mono text-sm text-[var(--text-muted)]">
            {rows.length === 0 ? "No scans recorded yet." : "No scans match this filter."}
          </p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Run an assessment on the dashboard and it will appear here.
          </p>
        </div>
      )}

      {filtered && filtered.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3 font-medium">Target</th>
                <th className="px-5 py-3 font-medium">Grade</th>
                <th className="px-5 py-3 font-medium">Score</th>
                <th className="hidden px-5 py-3 font-medium md:table-cell">Key exchange</th>
                <th className="hidden px-5 py-3 font-medium lg:table-cell">Scanned</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg-elevated)]">
                  <td className="px-5 py-3 font-medium">
                    {row.target}
                    {row.kind === "rpc" && (
                      <span className="ml-2 rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent)]">
                        RPC
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${GRADE_STYLE[row.grade] ?? GRADE_STYLE.UNKNOWN}`}>
                      {row.grade}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono">{row.score}</td>
                  <td className="hidden px-5 py-3 font-mono text-[var(--text-muted)] md:table-cell">
                    {row.group || "unknown"}
                  </td>
                  <td className="hidden px-5 py-3 text-[var(--text-muted)] lg:table-cell">
                    {new Date(row.scannedAt).toUTCString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
