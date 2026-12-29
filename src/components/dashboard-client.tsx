"use client";

import { severityOf } from "@/lib/severity";
import { useEffect, useState } from "react";
import { remediationFor } from "@/lib/remediation";
import type { ScanResult } from "@/lib/scan";
import { buildPdf } from "@/lib/pdf-report";

interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
  level?: string;
  breakdown?: Array<{ check: string; points: number; max: number; note?: string }>;
  compliance?: Array<{ framework: string; status: string; failed: string[]; unknown: string[] }>;
}

interface ScanResponse {
  ok: boolean;
  error?: string;
  id?: string;
  target?: string;
  scannedAt?: string;
  versions?: Record<string, { status: string; detail?: string }>;
  handshake?: { ok: boolean; protocol?: string; cipher?: string; group?: string };
  classicalOnly?: { ok: boolean; measured?: boolean };
  hybridOnly?: { ok: boolean; measured?: boolean };
  certSig?: string;
  issuer?: string;
  validTo?: string;
  edge?: string;
  server?: string;
  groups?: Record<string, boolean>;
  ciphers?: { tls12: string[]; tls13: string[] };
  changes?: Array<{ path: string; before: string; after: string; kind: string }>;
  perAddress?: Array<{ ip: string; tls13: boolean; pq: boolean; group?: string; reachable?: boolean }>;
  assessment?: Assessment;
  previous?: { id: string; scannedAt: string; grade: string; score: number } | null;
}

const GRADE_STYLES: Record<string, { color: string; bg: string }> = {
  A: { color: "#2dd4bf", bg: "rgba(45,212,191,0.12)" },
  B: { color: "#fbbf24", bg: "rgba(251,191,36,0.12)" },
  C: { color: "#f87171", bg: "rgba(248,113,113,0.12)" },
  UNKNOWN: { color: "#9ba3b4", bg: "rgba(155,163,180,0.12)" },
};

function probeText(p: { ok: boolean; measured?: boolean } | undefined, name: string): string {
  if (p?.measured === false && !p.ok) return "not measured";
  return p?.ok ? `${name} accepted` : `${name} rejected`;
}


const SEV_DOT: Record<string, string> = {
  bad: "bg-red-400",
  warn: "bg-amber-400",
  good: "bg-emerald-400",
  muted: "bg-slate-500",
};

function EvidenceRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[var(--border)] py-3 sm:flex-row sm:items-baseline sm:justify-between">
      <span className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
      <span className="text-right">
        <span className="block text-sm font-medium">{value}</span>
        {note && <span className="block text-xs text-[var(--text-muted)]">{note}</span>}
      </span>
    </div>
  );
}

export default function DashboardClient() {
  const [host, setHost] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [tracked, setTracked] = useState<{ id: string; findingCode: string; owner: string; due: string; status: string; overdue: boolean }[]>([]);

  const target = result?.target;
  useEffect(() => {
    if (!target) return;
    fetch(`/api/remediations?target=${encodeURIComponent(target)}`)
      .then((r) => r.json()).then((d) => setTracked(d.items ?? [])).catch(() => undefined);
  }, [target]);

  async function trackFinding(findingCode: string) {
    const owner = window.prompt("Owner (name or team)?")?.trim();
    const due = owner ? window.prompt("Due date (YYYY-MM-DD)?")?.trim() : undefined;
    if (!owner || !due) return;
    const res = await fetch("/api/remediations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target, findingCode, owner, due }),
    });
    const data = await res.json();
    if (!data.ok) return setError(data.error ?? "Could not track item.");
    const list = await fetch(`/api/remediations?target=${encodeURIComponent(target ?? "")}`).then((r) => r.json());
    setTracked(list.items ?? []);
  }

  async function runScan(e: React.FormEvent) {
    e.preventDefault();
    const value = host.trim();
    if (!value) return;
    setLoading(true);
    setError("");
    setResult(null);
    setStatus(`Probing TLS handshake for ${value}... this takes a few seconds.`);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: value }),
      });
      const data: ScanResponse = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Scan failed.");
      setResult(data);
      setStatus("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
      setStatus("");
    } finally {
      setLoading(false);
    }
  }

  async function downloadPdf() {
    if (!result?.assessment) return;
    setDownloading(true);
    try {
      const blob = buildPdf(result);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pqc-assessment-${result.target}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  const a = result?.assessment;
  const gradeStyle = a ? (GRADE_STYLES[a.grade] ?? GRADE_STYLES.UNKNOWN) : GRADE_STYLES.UNKNOWN;

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
        Assessment dashboard
      </p>
      <h1 className="mb-10 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
        Grade a domain
      </h1>

      <form onSubmit={runScan} className="flex max-w-[720px] flex-col gap-3 sm:flex-row">
        <label htmlFor="dash-host" className="sr-only">Domain to assess</label>
        <input
          id="dash-host"
          type="text"
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="example.com"
          required
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-3.5 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-push rounded-full bg-[var(--accent)] px-7 py-3.5 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
        >
          {loading ? "Scanning..." : "Assess"}
        </button>
      </form>

      {status && (
        <p className="mt-6 max-w-[720px] rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-4 font-mono text-sm text-[var(--text-muted)]">
          {status}
        </p>
      )}
      {error && (
        <p className="mt-6 max-w-[720px] rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-4 text-sm text-red-300">
          {error}
        </p>
      )}

      {!result && !loading && !error && (
        <div className="mt-16 rounded-2xl border border-dashed border-[var(--border)] p-16 text-center">
          <p className="font-mono text-sm text-[var(--text-muted)]">No scan yet.</p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Enter a public domain above to run a live TLS assessment.
          </p>
        </div>
      )}

      {result && a && (
        <div className="mt-10 space-y-8">
          {/* Grade header */}
          <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <div
              className="flex h-[84px] w-[84px] flex-none items-center justify-center rounded-2xl border-2 font-mono text-4xl font-extrabold"
              style={{ color: gradeStyle.color, background: gradeStyle.bg, borderColor: gradeStyle.color }}
            >
              {a.grade}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
                {result.target} - {result.scannedAt ? new Date(result.scannedAt).toUTCString() : ""}
              </p>
              <strong className="mt-1 block text-2xl font-semibold tracking-[-0.01em]">{a.label}</strong>
              <span className="mt-1 block max-w-[60ch] text-sm text-[var(--text-muted)]">{a.summary}</span>
            </div>
            <div className="flex-none text-right font-mono">
              <span className="text-5xl font-bold">{a.score}</span>
              <span className="text-[var(--text-muted)]">/100</span>
            </div>
          </div>

          {/* Previous comparison */}
          {result.previous && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Comparison with previous scan
              </h2>
              <p className="text-sm">
                Previous scan ({new Date(result.previous.scannedAt).toUTCString()}): grade{" "}
                <span className="font-mono font-bold">{result.previous.grade}</span>, score{" "}
                <span className="font-mono font-bold">{result.previous.score}</span>.{" "}
                {result.previous.score < a.score
                  ? `Improved by ${a.score - result.previous.score} points.`
                  : result.previous.score > a.score
                    ? `Regressed by ${result.previous.score - a.score} points.`
                    : "No change in score."}
              </p>
            </div>
          )}

          {a.compliance && a.compliance.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Policy frameworks</h2>
              <ul className="space-y-3 text-sm">
                {a.compliance.map((c) => (
                  <li key={c.framework}>
                    <span className="font-medium">{c.framework}</span>{" "}
                    <span className="font-mono text-xs uppercase text-[var(--text-muted)]">{c.status}</span>
                    {[...c.failed.map((t) => `fails: ${t}`), ...c.unknown.map((t) => `not measured: ${t}`)].map((t) => (
                      <div key={t} className="text-[var(--text-muted)]">{t}</div>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {a.breakdown && a.breakdown.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-1 text-xl font-semibold tracking-[-0.01em]">
                Score breakdown <span className="font-mono text-sm text-[var(--text-muted)]">· level {a.level}</span>
              </h2>
              <table className="mt-4 w-full text-sm">
                <tbody>
                  {a.breakdown.map((r) => (
                    <tr key={r.check} className="border-t border-[var(--border)]">
                      <td className="py-2">{r.check}{r.note ? <span className="text-[var(--text-muted)]"> · {r.note}</span> : null}</td>
                      <td className="py-2 text-right font-mono">{r.max ? `${r.points}/${r.max}` : r.points || "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.versions && result.handshake && remediationFor(result as unknown as ScanResult).length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">How to fix it</h2>
              <div className="space-y-5">
                {remediationFor(result as unknown as ScanResult).map((r) => (
                  <div key={r.code}>
                    <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{r.title} <span className="text-[var(--text-muted)]">({r.stack})</span></span>
                      <span className="flex gap-3">
                        <button type="button" className="text-xs underline" onClick={() => navigator.clipboard?.writeText(r.snippet)}>
                          Copy
                        </button>
                        <button type="button" className="text-xs underline" onClick={() => trackFinding(r.code)}>
                          Track this
                        </button>
                      </span>
                    </div>
                    <pre className="overflow-x-auto rounded-lg bg-[var(--bg)] p-3 font-mono text-xs">{r.snippet}</pre>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tracked.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Tracked fixes</h2>
              <ul className="space-y-2 text-sm">
                {tracked.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3">
                    <span className="font-mono">{t.findingCode}</span>
                    <span>{t.owner}</span>
                    <span className={t.overdue ? "text-red-400" : "text-[var(--text-muted)]"}>
                      {t.status === "closed" ? "fixed (verified by scan)" : `due ${t.due}${t.overdue ? " - overdue" : ""}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.perAddress && result.perAddress.length > 1 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Resolved addresses</h2>
              <table className="w-full text-sm">
                <tbody>
                  {result.perAddress.map((r) => (
                    <tr key={r.ip} className="border-t border-[var(--border)]">
                      <td className="py-2 font-mono">{r.ip}</td>
                      <td className="py-2 text-right">{r.reachable === false ? "unreachable, not measured" : `${r.tls13 ? "TLS 1.3" : "no TLS 1.3"} · ${r.pq ? "hybrid PQ" : "classical"}${r.group ? ` (${r.group})` : ""}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.ciphers && (result.ciphers.tls12.length > 0 || result.ciphers.tls13.length > 0) && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Accepted cipher suites</h2>
              <p className="font-mono text-xs text-[var(--text-muted)]">TLS 1.3</p>
              <p className="mb-3 font-mono text-sm">{result.ciphers.tls13.join(", ") || "none"}</p>
              <p className="font-mono text-xs text-[var(--text-muted)]">TLS 1.2</p>
              <p className="font-mono text-sm">{result.ciphers.tls12.join(", ") || "none"}</p>
            </div>
          )}

          {result.groups && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Key exchange groups</h2>
              <table className="w-full text-sm">
                <tbody>
                  {Object.entries(result.groups).map(([g, ok]) => (
                    <tr key={g} className="border-t border-[var(--border)]">
                      <td className="py-2 font-mono">{g}</td>
                      <td className="py-2 text-right">{ok ? "accepted" : "rejected"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.changes && result.changes.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
              <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Since last scan</h2>
              <ul className="space-y-1 text-sm">
                {result.changes.map((c, i) => (
                  <li key={i}>
                    <span className="font-medium">{c.path}</span>:{" "}
                    <span className="text-[var(--text-muted)]">{c.before} → {c.after}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Protocol analysis */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">TLS protocol analysis</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {Object.entries(result.versions ?? {}).map(([label, v]) => (
                <div key={label} className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${SEV_DOT[severityOf(label, v.status)]}`} />
                    <span className="font-mono text-xs text-[var(--text-muted)]">{label}</span>
                  </div>
                  <p className="mt-2 text-sm font-medium capitalize">{v.status}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Evidence */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">Evidence</h2>
            <EvidenceRow label="Protocol" value={result.handshake?.protocol ?? "unknown"} note="Default client handshake" />
            <EvidenceRow label="Cipher suite" value={result.handshake?.cipher ?? "unknown"} note="Negotiated on TLS 1.3" />
            <EvidenceRow
              label="Key exchange"
              value={result.handshake?.group ?? "unknown"}
              note={probeText(result.hybridOnly, "Hybrid probe")}
            />
            <EvidenceRow
              label="Classical probe"
              value={probeText(result.classicalOnly, "X25519")}
              note="Forced X25519-only client"
            />
            <EvidenceRow
              label="Hybrid probe"
              value={probeText(result.hybridOnly, "X25519MLKEM768")}
              note="Forced hybrid-only client"
            />
            <EvidenceRow label="Certificate signature" value={result.certSig || "unknown"} note="DER signature OID" />
            <EvidenceRow label="Issuer" value={result.issuer || "unknown"} />
            <EvidenceRow label="Certificate valid to" value={result.validTo || "unknown"} />
            <EvidenceRow label="Edge" value={result.edge || "unknown"} note="HTTP response headers" />
          </div>

          {/* Findings + remediation */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">Findings</h2>
              {(
                [
                  ["Drop", a.drop, "text-red-300"],
                  ["Later", a.later, "text-slate-300"],
                ] as Array<[string, string[], string]>
              ).map(([heading, items, color]) => (
                <div key={heading} className="mb-6">
                  <h3 className={`mb-2 font-mono text-xs uppercase tracking-[0.2em] ${color}`}>{heading}</h3>
                  <ul className="list-disc pl-4 text-sm leading-relaxed">
                    {(items.length ? items : ["None."]).map((item, i) => (
                      <li key={i} className="mb-2">{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <h3 className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-emerald-300">Already fine</h3>
              <ul className="list-disc pl-4 text-sm leading-relaxed">
                {(a.fine.length ? a.fine : ["None."]).map((item, i) => (
                  <li key={i} className="mb-2">{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">Remediation</h2>
              <ul className="list-disc pl-4 text-sm leading-relaxed">
                {(a.upgrade.length ? a.upgrade : ["No upgrade needed."]).map((item, i) => (
                  <li key={i} className="mb-3">{item}</li>
                ))}
              </ul>
              <p className="mt-6 border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
                Scope note: hybrid key exchange on the public handshake is one layer of PQC readiness.
                It does not make a domain fully quantum-safe - certificates, internal services, and
                stored data need separate work.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-4">
            {result.id && (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/reports/${result.id}`)}
              >
                Copy report link
              </button>
            )}
            {result.id && (
              <span className="text-sm text-[var(--text-muted)]">
                Export:{" "}
                {(["json", "sarif", "csv", "html", "cbom"] as const).map((f, i) => (
                  <span key={f}>
                    {i > 0 && " · "}
                    <a className="underline" href={`/api/history/${result.id}?format=${f}`}>{f.toUpperCase()}</a>
                  </span>
                ))}
              </span>
            )}
            <button
              type="button"
              onClick={downloadPdf}
              disabled={downloading}
              className="btn-push rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
            >
              {downloading ? "Building PDF..." : "Download PDF report"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
