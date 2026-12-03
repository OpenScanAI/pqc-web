"use client";

import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";

interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  fine: string[];
}

interface ScanResponse {
  ok: boolean;
  error?: string;
  id?: string;
  target?: string;
  scannedAt?: string;
  versions?: Record<string, { status: string; detail?: string }>;
  handshake?: { ok: boolean; protocol?: string; cipher?: string; group?: string };
  classicalOnly?: { ok: boolean };
  hybridOnly?: { ok: boolean };
  certSig?: string;
  issuer?: string;
  validTo?: string;
  edge?: string;
  assessment?: Assessment;
  previous?: { id: string; scannedAt: string; grade: string; score: number } | null;
}

const GRADE_STYLES: Record<string, { color: string; bg: string }> = {
  A: { color: "#2dd4bf", bg: "rgba(45,212,191,0.12)" },
  B: { color: "#fbbf24", bg: "rgba(251,191,36,0.12)" },
  C: { color: "#f87171", bg: "rgba(248,113,113,0.12)" },
  UNKNOWN: { color: "#9ba3b4", bg: "rgba(155,163,180,0.12)" },
};

function severityOf(status: string): "bad" | "warn" | "good" | "muted" {
  if (status === "accepted") return "good";
  if (status === "rejected") return "bad";
  if (status === "unreachable") return "warn";
  return "muted";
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

function buildPdf(data: ScanResponse): Blob {
  const a = data.assessment!;
  const doc = new jsPDF({ format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(10, 10, 12);
  doc.rect(0, 0, pageW, 34, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(244, 244, 246);
  doc.text("PQC Readiness Assessment", 14, 17);
  doc.setFont("courier", "normal");
  doc.setFontSize(10);
  doc.setTextColor(232, 228, 216);
  doc.text("PQCScanX", 14, 25);

  let y = 46;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(10, 10, 12);
  doc.text(String(data.target), 14, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 110);
  doc.text(`Scanned: ${data.scannedAt ?? ""}`, 14, y);
  y += 10;

  const gradeColors: Record<string, [number, number, number]> = {
    A: [45, 212, 191],
    B: [251, 191, 36],
    C: [248, 113, 113],
    UNKNOWN: [155, 163, 180],
  };
  const [r, g, b] = gradeColors[a.grade] ?? gradeColors.UNKNOWN;
  doc.setFillColor(r, g, b);
  doc.rect(14, y, 34, 24, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(10, 10, 12);
  doc.text(a.grade, 31, y + 16, { align: "center" });
  doc.setFontSize(14);
  doc.text(a.label, 54, y + 8);
  doc.setFont("courier", "bold");
  doc.setFontSize(12);
  doc.setTextColor(60, 60, 70);
  doc.text(`Score: ${a.score}/100`, 54, y + 17);
  y += 34;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(40, 40, 48);
  const summaryLines = doc.splitTextToSize(a.summary, pageW - 28);
  doc.text(summaryLines, 14, y);
  y += summaryLines.length * 6 + 8;

  const section = (heading: string, items: string[], color: [number, number, number]) => {
    if (y > 260) { doc.addPage(); y = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...color);
    doc.text(heading, 14, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 48);
    if (!items.length) {
      doc.text("  None.", 14, y);
      y += 6;
    }
    for (const item of items) {
      const itemLines = doc.splitTextToSize(`  -  ${item}`, pageW - 28);
      if (y + itemLines.length * 5 > 280) { doc.addPage(); y = 20; }
      doc.text(itemLines, 14, y);
      y += itemLines.length * 5 + 2;
    }
    y += 4;
  };

  section("DROP", a.drop, [180, 60, 60]);
  section("UPGRADE", a.upgrade, [180, 130, 20]);
  section("LATER", a.later, [90, 100, 115]);
  section("ALREADY FINE", a.fine, [15, 118, 110]);

  doc.addPage();
  y = 20;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(10, 10, 12);
  doc.text("Evidence", 14, y);
  y += 8;
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 48);
  const evidence = [
    `Site: ${data.target}`,
    ...Object.entries(data.versions ?? {}).map(([label, v]) => `${label}: ${v.status}`),
    `Protocol: ${data.handshake?.protocol ?? "unknown"}`,
    `Cipher: ${data.handshake?.cipher ?? "unknown"}`,
    `Key exchange: ${data.handshake?.group ?? "auto"}`,
    `Classical X25519 only: ${data.classicalOnly?.ok ? "accepted" : "rejected"}`,
    `Hybrid X25519MLKEM768 only: ${data.hybridOnly?.ok ? "accepted" : "rejected"}`,
    `Certificate signature: ${data.certSig || "unknown"}`,
    `Issuer: ${data.issuer || "unknown"}`,
    `Certificate valid to: ${data.validTo || "unknown"}`,
    `Edge: ${data.edge || "unknown"}`,
  ];
  for (const line of evidence) {
    if (y > 282) { doc.addPage(); y = 20; }
    doc.text(line, 14, y);
    y += 4.5;
  }

  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 158);
    doc.text(
      `Scope: public HTTPS handshake only. Page ${page} of ${total}`,
      pageW / 2,
      290,
      { align: "center" }
    );
  }

  return doc.output("blob");
}

export default function DashboardClient() {
  const [host, setHost] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiQuestion, setAiQuestion] = useState("");

  useEffect(() => {
    fetch("/api/ai")
      .then((res) => res.json())
      .then((data) => setAiEnabled(Boolean(data.enabled)))
      .catch(() => setAiEnabled(false));
  }, []);

  async function askAi(mode: "explain" | "executive" | "question") {
    if (!result) return;
    setAiLoading(true);
    setAiError("");
    setAiText("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          question: aiQuestion || undefined,
          scan: result,
          previous: result.previous ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "AI request failed.");
      setAiText(data.analysis);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setAiLoading(false);
    }
  }

  async function runScan(e: React.FormEvent) {
    e.preventDefault();
    const value = host.trim();
    if (!value) return;
    setLoading(true);
    setError("");
    setResult(null);
    setStatus(`Probing TLS handshake for ${value}... this takes 5-15 seconds.`);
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

          {/* Protocol analysis */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
            <h2 className="mb-5 text-xl font-semibold tracking-[-0.01em]">TLS protocol analysis</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {Object.entries(result.versions ?? {}).map(([label, v]) => (
                <div key={label} className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${SEV_DOT[severityOf(v.status)]}`} />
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
              note={result.hybridOnly?.ok ? "Hybrid probe accepted" : "Hybrid probe rejected"}
            />
            <EvidenceRow
              label="Classical probe"
              value={result.classicalOnly?.ok ? "X25519 accepted" : "X25519 rejected"}
              note="Forced X25519-only client"
            />
            <EvidenceRow
              label="Hybrid probe"
              value={result.hybridOnly?.ok ? "X25519MLKEM768 accepted" : "X25519MLKEM768 rejected"}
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

          {/* AI analyst panel - only rendered when the deployment has AI configured */}
          {aiEnabled && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
              <h2 className="mb-2 text-xl font-semibold tracking-[-0.01em]">AI Security Analyst</h2>
              <p className="mb-5 text-xs leading-relaxed text-[var(--text-muted)]">
                The analyst interprets only the verified findings above. It does not invent findings,
                algorithm support, risk scores or remediation evidence.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => askAi("explain")}
                  disabled={aiLoading}
                  className="btn-push rounded-full border border-[var(--border)] px-5 py-2.5 text-sm font-semibold transition hover:border-[var(--accent)] disabled:opacity-60"
                >
                  Explain findings
                </button>
                <button
                  type="button"
                  onClick={() => askAi("executive")}
                  disabled={aiLoading}
                  className="btn-push rounded-full border border-[var(--border)] px-5 py-2.5 text-sm font-semibold transition hover:border-[var(--accent)] disabled:opacity-60"
                >
                  Executive summary
                </button>
              </div>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ask about this report..."
                  className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 text-sm text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => askAi("question")}
                  disabled={aiLoading || !aiQuestion.trim()}
                  className="btn-push rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
                >
                  Ask
                </button>
              </div>
              {aiLoading && (
                <p className="mt-5 font-mono text-sm text-[var(--text-muted)]">Analyzing findings...</p>
              )}
              {aiError && (
                <p className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
                  {aiError}
                </p>
              )}
              {aiText && (
                <div className="mt-5 whitespace-pre-wrap rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 text-sm leading-relaxed">
                  {aiText}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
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
