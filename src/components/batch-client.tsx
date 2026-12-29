"use client";

import { useState } from "react";

interface BatchHost {
  domain: string;
  status: "queued" | "scanning" | "done" | "failed";
  result?: {
    target?: string;
    grade?: string;
    score?: number;
    summary?: string;
    error?: string;
  };
}

interface Batch {
  id: string;
  createdAt: string;
  updatedAt: string;
  hosts: BatchHost[];
}

interface BatchProgress {
  total: number;
  done: number;
  failed: number;
}

const GRADE_STYLES: Record<string, string> = {
  A: "text-emerald-400",
  B: "text-amber-400",
  C: "text-red-400",
  UNKNOWN: "text-slate-400",
};

const MAX_HOSTS = 25;

export default function BatchClient() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [batchId, setBatchId] = useState("");
  const [batch, setBatch] = useState<Batch | null>(null);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [apex, setApex] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [found, setFound] = useState<{ names: string[]; truncated: boolean } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  async function findSubdomains() {
    setDiscovering(true);
    setError("");
    setFound(null);
    try {
      const res = await fetch(`/api/scan/discover?domain=${encodeURIComponent(apex.trim())}`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Discovery failed.");
      setFound({ names: data.names, truncated: data.truncated });
      setPicked(new Set(data.names.slice(0, MAX_HOSTS)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discovery failed.");
    } finally {
      setDiscovering(false);
    }
  }

  function togglePicked(name: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else if (next.size < MAX_HOSTS) next.add(name);
      return next;
    });
  }

  function addPicked() {
    const existing = input.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    setInput([...new Set([...existing, ...picked])].join("\n"));
  }

  async function startBatch(e: React.FormEvent) {
    e.preventDefault();
    const domains = input.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (domains.length === 0) return;
    if (domains.length > 25) {
      setError("Maximum 25 domains per batch.");
      return;
    }

    setLoading(true);
    setError("");
    setBatchId("");
    setBatch(null);
    setProgress(null);

    try {
      const res = await fetch("/api/scan/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Batch failed.");
      setBatchId(data.id);
      pollBatch(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch failed.");
      setLoading(false);
    }
  }

  async function pollBatch(id: string) {
    try {
      const res = await fetch(`/api/scan/batch/${id}`);
      const data = await res.json();
      if (res.ok && data.ok) {
        setBatch(data.batch);
        setProgress(data.progress);
        const remaining = data.progress.total - data.progress.done - data.progress.failed;
        if (remaining > 0) {
          setTimeout(() => pollBatch(id), 1500);
        } else {
          setLoading(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Polling failed.");
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!batchId) return;
    window.open(`/api/scan/batch/${batchId}?format=csv`, "_blank");
  }

  const remaining = progress ? progress.total - progress.done - progress.failed : 0;

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        Batch assessment
      </p>
      <h1 className="mb-10 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
        Scan many hosts
      </h1>

      <div className="mb-8 max-w-[720px]">
        <label htmlFor="apex" className="sr-only">Domain to discover subdomains for</label>
        <div className="flex gap-3">
          <input
            id="apex"
            value={apex}
            onChange={(e) => setApex(e.target.value)}
            placeholder="example.com"
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="button"
            onClick={findSubdomains}
            disabled={discovering || !apex.trim()}
            className="btn-push rounded-full border border-[var(--border)] px-6 py-3 font-semibold transition hover:opacity-85 disabled:opacity-60"
          >
            {discovering ? "Searching..." : "Find subdomains"}
          </button>
        </div>
        {found && (
          <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5">
            {found.names.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No subdomains found in Certificate Transparency logs.</p>
            ) : (
              <>
                <ul className="grid max-h-60 gap-1 overflow-y-auto text-sm sm:grid-cols-2">
                  {found.names.map((n) => (
                    <li key={n}>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={picked.has(n)} onChange={() => togglePicked(n)} />
                        <span className="truncate font-mono">{n}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                  <span>
                    {picked.size} selected (max {MAX_HOSTS} per batch)
                    {found.truncated ? ". List capped at 100 names." : ""}
                  </span>
                  <button
                    type="button"
                    onClick={addPicked}
                    disabled={picked.size === 0}
                    className="btn-push rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60"
                  >
                    Add to batch
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <form onSubmit={startBatch} className="flex max-w-[720px] flex-col gap-3">
        <label htmlFor="batch-hosts" className="sr-only">Domains to scan</label>
        <textarea
          id="batch-hosts"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="example.com&#10;api.example.com&#10;blog.example.com"
          rows={6}
          required
          className="min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-4 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--text-muted)]">Up to 25 domains, comma or newline separated.</span>
          <button
            type="submit"
            disabled={loading}
            className="btn-push rounded-full bg-[var(--accent)] px-7 py-3.5 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
          >
            {loading ? "Scanning..." : "Scan all"}
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-6 max-w-[720px] rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-4 text-sm text-red-300">
          {error}
        </p>
      )}

      {batch && (
        <div className="mt-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
                Batch {batch.id}
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {progress?.done} done{progress && progress.failed > 0 ? `, ${progress.failed} failed` : ""}
                {remaining > 0 ? `, ${remaining} remaining` : ""}
              </p>
            </div>
            {remaining === 0 && (
              <button
                type="button"
                onClick={downloadCsv}
                className="btn-push rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--accent-ink)] transition hover:opacity-85"
              >
                Download CSV
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]">
            <table className="w-full text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--bg)]">
                <tr>
                  <th className="px-6 py-3 text-left font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">Host</th>
                  <th className="px-6 py-3 text-left font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">Status</th>
                  <th className="px-6 py-3 text-left font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">Grade</th>
                  <th className="px-6 py-3 text-left font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">Score</th>
                  <th className="px-6 py-3 text-left font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">Summary</th>
                </tr>
              </thead>
              <tbody>
                {batch.hosts.map((h) => (
                  <tr key={h.domain} className="border-b border-[var(--border)] last:border-0">
                    <td className="px-6 py-3 font-medium">{h.domain}</td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex h-2 w-2 rounded-full ${
                        h.status === "done" ? "bg-emerald-400" :
                        h.status === "failed" ? "bg-red-400" :
                        h.status === "scanning" ? "bg-amber-400 animate-pulse" :
                        "bg-slate-500"
                      }`} />
                      <span className="ml-2 capitalize">{h.status}</span>
                    </td>
                    <td className={`px-6 py-3 font-mono font-bold ${GRADE_STYLES[h.result?.grade ?? "UNKNOWN"]}`}>
                      {h.result?.grade ?? "—"}
                    </td>
                    <td className="px-6 py-3 font-mono">{h.result?.score ?? "—"}</td>
                    <td className="px-6 py-3 text-[var(--text-muted)]">
                      {h.result?.summary ?? h.result?.error ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
