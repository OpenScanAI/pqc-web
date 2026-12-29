"use client";

import { useState } from "react";

interface SshResult {
  target: string;
  banner: string;
  kexAlgorithms: string[];
  hostKeyAlgorithms: string[];
  pqKex: string[];
  error?: string;
}

export default function SshClient() {
  const [target, setTarget] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SshResult | null>(null);

  async function runScan(e: React.FormEvent) {
    e.preventDefault();
    if (!target.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/scan/ssh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: target.trim() }),
      });
      const data: SshResult & { ok?: boolean; error?: string } = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "SSH scan failed.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SSH scan failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        SSH assessment
      </p>
      <h1 className="mb-10 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
        Check SSH PQ key exchange
      </h1>

      <form onSubmit={runScan} className="flex max-w-[720px] flex-col gap-3 sm:flex-row">
        <label htmlFor="ssh-host" className="sr-only">SSH target</label>
        <input
          id="ssh-host"
          type="text"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="ssh://example.com:22"
          required
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3.5 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-push rounded-full bg-[var(--accent)] px-7 py-3.5 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
        >
          {loading ? "Scanning..." : "Scan SSH"}
        </button>
      </form>

      {error && (
        <p className="mt-6 max-w-[720px] rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-4 text-sm text-red-300">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-10 space-y-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">SSH result</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-[var(--border)] py-2">
                <span className="text-[var(--text-muted)]">Target</span>
                <span className="font-mono">{result.target}</span>
              </div>
              <div className="flex justify-between border-b border-[var(--border)] py-2">
                <span className="text-[var(--text-muted)]">Banner</span>
                <span className="font-mono">{result.banner || "unknown"}</span>
              </div>
              <div className="flex justify-between border-b border-[var(--border)] py-2">
                <span className="text-[var(--text-muted)]">PQ key exchange</span>
                <span className={result.pqKex.length > 0 ? "text-emerald-400" : "text-red-400"}>
                  {result.pqKex.length > 0 ? result.pqKex.join(", ") : "None offered"}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <h2 className="mb-4 text-lg font-semibold">Key exchange algorithms</h2>
            <div className="flex flex-wrap gap-2">
              {result.kexAlgorithms.map((alg) => (
                <span
                  key={alg}
                  className={`rounded-full px-3 py-1 text-xs font-mono ${
                    /mlkem|sntrup/i.test(alg)
                      ? "bg-emerald-400/10 text-emerald-400"
                      : "border border-[var(--border)] text-[var(--text-muted)]"
                  }`}
                >
                  {alg}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
