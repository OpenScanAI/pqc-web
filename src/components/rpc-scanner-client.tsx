"use client";

import { useState } from "react";
import { buildPdf, type ReportData } from "@/lib/pdf-report";

interface HeaderFinding {
  header: string;
  status: "good" | "warn" | "bad" | "info";
  value?: string;
  note: string;
}

interface StandardFinding {
  standard: string;
  algorithm: string;
  status: "detected" | "not-detected" | "not-measured";
  evidence: string;
}

interface ScanResponse {
  ok: boolean;
  error?: string;
  id?: string;
  url?: string;
  target?: string;
  scannedAt?: string;
  cached?: boolean;
  rpc?: {
    family: string;
    chainId?: number;
    network?: string;
    clientVersion?: string;
    blockHeight?: number;
    latencyMs?: number;
    requiresAuth?: boolean;
    evidence: Array<{ method: string; value: string }>;
    notes: string[];
  };
  chainLayer?: {
    verdict: "classical" | "unusual" | "not-observable" | "not-measured";
    findings: Array<{ hash: string; scheme: string; detail: string }>;
    sampleTxs: number;
    sampleBlocks: number;
    signers: string[];
    latestBlock?: number;
    latestBlockAgeSec?: number;
    blockCadenceSec?: number;
    evidence: string[];
    caveat?: string;
  };
  tls?: {
    versions: Record<string, { status: string; detail?: string }>;
    handshake: { ok: boolean; protocol?: string; cipher?: string; group?: string };
    edge: string;
    server?: string;
    source?: string;
  };
  headers?: HeaderFinding[];
  cert?: {
    signatureAlgorithm: string;
    pqSignature: boolean;
    publicKeyAlgorithm: string;
    publicKeyDetail?: string;
    issuer: string;
    validTo: string;
    daysToExpiry?: number;
    selfSigned: boolean;
    chainLength: number;
  } | null;
  standards?: StandardFinding[];
  assessment?: {
    grade: string;
    score: number;
    label: string;
    summary: string;
    drop: string[];
    upgrade: string[];
    later: string[];
    fine: string[];
    evidenceLines: string[];
    limitations: string[];
    level?: string;
    breakdown?: Array<{ check: string; points: number; max: number; note?: string }>;
  compliance?: Array<{ framework: string; status: string; failed: string[]; unknown: string[] }>;
  };
  previous?: { id: string; scannedAt: string; grade: string; score: number } | null;
}

const GRADE_STYLES: Record<string, { color: string; bg: string }> = {
  A: { color: "#2dd4bf", bg: "rgba(45,212,191,0.12)" },
  B: { color: "#fbbf24", bg: "rgba(251,191,36,0.12)" },
  C: { color: "#f87171", bg: "rgba(248,113,113,0.12)" },
  UNKNOWN: { color: "#9ba3b4", bg: "rgba(155,163,180,0.12)" },
};

const STATUS_DOT: Record<string, string> = {
  good: "bg-emerald-400",
  detected: "bg-emerald-400",
  warn: "bg-amber-400",
  "not-measured": "bg-slate-500",
  info: "bg-slate-500",
  bad: "bg-red-400",
  "not-detected": "bg-amber-400",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
      <h3 className="mb-4 text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[var(--border)] py-3 last:border-0 sm:flex-row sm:items-baseline sm:justify-between">
      <span className="font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
      <span className={`text-right text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

export default function RpcScannerClient() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);

  function downloadPdf() {
    if (!result?.assessment) return;
    // The PDF builder reads the flat TLS fields; RPC results nest them under `tls`.
    const data = { ...result.tls, rpc: true, id: result.id, target: result.target, scannedAt: result.scannedAt, assessment: result.assessment } as unknown as ReportData;
    const url = URL.createObjectURL(buildPdf(data));
    const link = document.createElement("a");
    link.href = url;
    link.download = `pqc-rpc-assessment-${result.target?.replace(/[^a-z0-9.-]/gi, "_")}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function runScan(e: React.FormEvent) {
    e.preventDefault();
    const value = url.trim();
    if (!value) return;
    setLoading(true);
    setError("");
    setResult(null);
    setStatus(`Identifying network and probing TLS for ${value}… this takes a few seconds.`);
    try {
      const res = await fetch("/api/rpc-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value }),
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

  const a = result?.assessment;
  const gradeStyle = GRADE_STYLES[a?.grade ?? "UNKNOWN"] ?? GRADE_STYLES.UNKNOWN;

  return (
    <div className="space-y-6">
      <form onSubmit={runScan} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://erpc.xinfin.network"
          className="flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-3 font-mono text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-push rounded-full border border-[var(--border)] px-6 py-3 text-sm font-semibold transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-50"
        >
          {loading ? "Scanning…" : "Scan endpoint"}
        </button>
      </form>

      {status && <p className="text-sm text-[var(--text-muted)]">{status}</p>}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>
      )}

      {result?.ok && a && (
        <div className="space-y-6">
          <section
            className="rounded-2xl border border-[var(--border)] p-6"
            style={{ background: gradeStyle.bg }}
          >
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-mono text-5xl font-bold" style={{ color: gradeStyle.color }}>
                {a.grade}
              </span>
              <div>
                <p className="text-lg font-semibold" style={{ color: gradeStyle.color }}>
                  {a.label} · {a.score}/100
                </p>
                {result.tls && result.tls.edge !== "unknown" && (
                  <span className="mt-1 inline-block rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                    TLS terminated at {result.tls.edge} edge — not the node itself
                  </span>
                )}
                <p className="mt-1 max-w-[70ch] text-sm text-[var(--text-muted)]">{a.summary}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              {result.url} · scanned {result.scannedAt ? new Date(result.scannedAt).toUTCString() : ""}
              {result.cached ? " · cached result" : ""}
              {result.previous
                ? ` · previous scan ${new Date(result.previous.scannedAt).toUTCString()} graded ${result.previous.grade} (${result.previous.score})`
                : ""}
            </p>
          </section>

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
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6">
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

          {result.rpc && (
            <Section title="Endpoint identity">
              {result.rpc.family !== "unknown" ? (
                <div>
                  <Row label="Network" value={result.rpc.network ?? result.rpc.family} />
                  <Row label="Protocol family" value={result.rpc.family.toUpperCase()} mono />
                  {result.rpc.chainId !== undefined && <Row label="Chain ID" value={result.rpc.chainId} mono />}
                  {result.rpc.clientVersion && <Row label="Client" value={result.rpc.clientVersion} mono />}
                  {result.rpc.blockHeight !== undefined && (
                    <Row label="Block height" value={result.rpc.blockHeight.toLocaleString("en-US")} mono />
                  )}
                  {result.rpc.latencyMs !== undefined && <Row label="Latency" value={`${result.rpc.latencyMs} ms`} mono />}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.rpc.evidence.map((ev) => (
                      <span
                        key={ev.method}
                        className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-xs text-[var(--text-muted)]"
                        title={ev.value}
                      >
                        {ev.method}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  {result.rpc.requiresAuth
                    ? "The endpoint requires authentication. TLS, certificate and header checks still ran."
                    : "No JSON-RPC family (EVM, Solana, Substrate) answered. TLS, certificate and header checks still ran."}
                </p>
              )}
            </Section>
          )}

          {result.chainLayer && result.chainLayer.verdict !== "not-measured" && (
            <Section title="Chain layer">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    result.chainLayer.verdict === "classical"
                      ? "bg-amber-400/10 text-amber-300"
                      : result.chainLayer.verdict === "unusual"
                        ? "bg-red-400/10 text-red-300"
                        : "bg-[var(--bg)] text-[var(--text-muted)]"
                  }`}
                >
                  {result.chainLayer.verdict === "classical"
                    ? "classical signatures observed"
                    : result.chainLayer.verdict === "unusual"
                      ? "unusual signatures — needs review"
                      : "not observable"}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {result.chainLayer.sampleTxs} transaction(s) sampled across the last {result.chainLayer.sampleBlocks} blocks
                </span>
              </div>
              {result.chainLayer.latestBlock !== undefined && (
                <Row
                  label="Latest block"
                  value={`${result.chainLayer.latestBlock.toLocaleString("en-US")}${
                    result.chainLayer.latestBlockAgeSec !== undefined
                      ? ` · ${result.chainLayer.latestBlockAgeSec}s ago`
                      : ""
                  }${
                    result.chainLayer.blockCadenceSec !== undefined
                      ? ` · ~${result.chainLayer.blockCadenceSec}s cadence`
                      : ""
                  }`}
                  mono
                />
              )}
              {result.chainLayer.signers.length > 0 && (
                <Row label="Sampled signers" value={result.chainLayer.signers.length} mono />
              )}
              {result.chainLayer.findings.length > 0 && (
                <div className="mt-3 space-y-2">
                  {result.chainLayer.findings.slice(0, 5).map((f) => (
                    <div key={f.hash} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2">
                      <p className="font-mono text-xs text-[var(--text-muted)]">{f.hash.slice(0, 20)}…</p>
                      <p className="text-xs">{f.detail}</p>
                    </div>
                  ))}
                </div>
              )}
              {result.chainLayer.caveat && (
                <p className="mt-3 text-xs text-[var(--text-muted)]">{result.chainLayer.caveat}</p>
              )}
            </Section>
          )}

          {result.standards && (
            <Section title="NIST PQC standards">
              <div className="space-y-3">
                {result.standards.map((s) => (
                  <div key={s.standard} className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[s.status] ?? "bg-slate-500"}`} />
                    <div>
                      <p className="text-sm font-semibold">
                        {s.standard} — {s.algorithm}
                        <span className="ml-2 text-xs font-normal uppercase tracking-wide text-[var(--text-muted)]">
                          {s.status.replace("-", " ")}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">{s.evidence}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {result.tls && (
            <Section title="TLS">
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(result.tls.versions).map(([label, v]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3"
                  >
                    <span className="text-sm font-medium">{label}</span>
                    <span
                      className={`text-xs font-semibold ${
                        v.status === "accepted"
                          ? label === "TLS 1.3" || label === "TLS 1.2"
                            ? "text-emerald-300"
                            : "text-red-300"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <Row label="Key exchange" value={result.tls.handshake.group ?? "unknown"} mono />
                <Row label="Cipher" value={result.tls.handshake.cipher ?? "unknown"} mono />
                <Row label="TLS edge" value={result.tls.edge} mono />
                {result.tls.server && <Row label="Server header" value={result.tls.server} mono />}
              </div>
            </Section>
          )}

          {result.cert && (
            <Section title="Certificate">
              <Row label="Signature algorithm" value={result.cert.signatureAlgorithm || "unrecognized"} mono />
              <Row
                label="Public key"
                value={`${result.cert.publicKeyAlgorithm || "unknown"}${result.cert.publicKeyDetail ? ` · ${result.cert.publicKeyDetail}` : ""}`}
                mono
              />
              <Row label="Issuer" value={result.cert.issuer || "unknown"} />
              <Row
                label="Valid until"
                value={`${result.cert.validTo}${result.cert.daysToExpiry !== undefined ? ` (${result.cert.daysToExpiry} days)` : ""}`}
              />
              <Row label="Chain length" value={result.cert.chainLength} mono />
              {result.cert.selfSigned && <Row label="Note" value="Self-signed certificate" />}
            </Section>
          )}

          {result.headers && result.headers.length > 0 && (
            <Section title="HTTP headers">
              <div className="space-y-3">
                {result.headers.map((h) => (
                  <div key={h.header} className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[h.status] ?? "bg-slate-500"}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {h.header}
                        {h.value && (
                          <span className="ml-2 break-all font-mono text-xs font-normal text-[var(--text-muted)]">
                            {h.value}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">{h.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title="Evidence">
            <ul className="list-disc space-y-2 pl-5 text-sm text-[var(--text-muted)]">
              {a.evidenceLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </Section>

          {a.limitations.length > 0 && (
            <Section title="Scope and limitations">
              <ul className="list-disc space-y-2 pl-5 text-sm text-[var(--text-muted)]">
                {a.limitations.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </Section>
          )}

          <div className="flex flex-wrap items-center justify-end gap-4">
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
              className="btn-push rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--accent-ink)] transition hover:opacity-85"
            >
              Download PDF report
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
