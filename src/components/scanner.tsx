"use client";

import { useRef, useState } from "react";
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
}

const GRADE_STYLES: Record<string, { color: string; bg: string }> = {
  A: { color: "#2dd4bf", bg: "rgba(45,212,191,0.12)" },
  B: { color: "#fbbf24", bg: "rgba(251,191,36,0.12)" },
  C: { color: "#f87171", bg: "rgba(248,113,113,0.12)" },
  UNKNOWN: { color: "#9ba3b4", bg: "rgba(155,163,180,0.12)" },
};

function buildReportText(data: ScanResponse): string {
  const v = data.versions ?? {};
  const h = data.handshake ?? { ok: false };
  const lines = [
    `Site: ${data.target}`,
    "Protocols:",
    ...Object.entries(v).map(([label, r]) => `  ${label}: ${r.status}`),
    "",
    "Handshake (default client):",
    `  protocol: ${h.protocol ?? "unknown"}`,
    `  cipher: ${h.cipher ?? "unknown"}`,
    `  key exchange: ${h.group ?? "auto"}`,
    "",
    "Key exchange if the client offers only one group:",
    `  classical X25519 only: ${data.classicalOnly?.ok ? "accepted" : "rejected"}`,
    `  hybrid X25519MLKEM768 only: ${data.hybridOnly?.ok ? "accepted" : "rejected"}`,
    `Certificate signature: ${data.certSig || "unknown"}`,
    `Issuer: ${data.issuer || "unknown"}`,
    `Certificate valid to: ${data.validTo || "unknown"}`,
    `Edge: ${data.edge || "unknown"}`,
  ];
  return lines.join("\n");
}

function buildPdf(data: ScanResponse): Blob {
  const a = data.assessment!;
  const doc = new jsPDF({ format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(11, 13, 16);
  doc.rect(0, 0, pageW, 34, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(242, 244, 248);
  doc.text("PQC Readiness Assessment", 14, 17);
  doc.setFont("courier", "normal");
  doc.setFontSize(10);
  doc.setTextColor(45, 212, 191);
  doc.text("tls-pq-check", 14, 25);

  let y = 46;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(11, 13, 16);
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
  doc.setTextColor(11, 13, 16);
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
  doc.setTextColor(11, 13, 16);
  doc.text("Raw scan output", 14, y);
  y += 8;
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 48);
  const rawLines = doc.splitTextToSize(buildReportText(data), pageW - 28);
  for (const line of rawLines) {
    if (y > 282) { doc.addPage(); y = 20; }
    doc.text(line, 14, y);
    y += 4;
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

export default function Scanner() {
  const [host, setHost] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [downloading, setDownloading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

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
      setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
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
    <section id="scanner" className="border-y border-[var(--border)] bg-[var(--bg-elevated)]">
      <div className="mx-auto max-w-[1400px] px-6 py-28">
        <p className="mb-6 text-xs font-semibold uppercase tracking-[0.25em] text-[var(--text-muted)]">
          The scanner
        </p>
        <h2 className="mb-4 max-w-[16ch] text-4xl font-bold tracking-tight md:text-6xl">
          Run a live assessment
        </h2>
        <p className="mb-12 max-w-[52ch] text-[var(--text-muted)]">
          Enter a public domain. The platform probes its real TLS handshake and grades its post-quantum readiness.
        </p>

        <form onSubmit={runScan} className="flex max-w-[720px] flex-col gap-3 sm:flex-row">
          <label htmlFor="scan-host" className="sr-only">Domain to assess</label>
          <input
            id="scan-host"
            type="text"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            placeholder="example.com"
            required
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-6 py-3.5 text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-glow)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-[var(--accent)] px-7 py-3.5 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
          >
            {loading ? "Scanning..." : "Assess"}
          </button>
        </form>
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.15em] text-[var(--text-muted)]">
          Public domains only. Private or reserved addresses are refused.
        </p>

        {status && (
          <p className="mt-6 max-w-[720px] rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-4 font-mono text-sm text-[var(--text-muted)]">
            {status}
          </p>
        )}

        {error && (
          <p className="mt-6 max-w-[720px] rounded-2xl border border-red-400/30 bg-red-400/10 px-5 py-4 text-sm text-red-300">
            {error}
          </p>
        )}

        {result && a && (
          <div
            ref={panelRef}
            className="mt-10 max-w-[1100px] rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-8"
          >
            <div className="flex flex-wrap items-center gap-6 border-b border-[var(--border)] pb-7">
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
                <strong className="mt-1 block text-2xl font-bold tracking-tight">{a.label}</strong>
                <span className="mt-1 block max-w-[60ch] text-sm text-[var(--text-muted)]">{a.summary}</span>
              </div>
              <div className="flex-none text-right font-mono">
                <span className="text-5xl font-bold">{a.score}</span>
                <span className="text-[var(--text-muted)]">/100</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 pt-7 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["Drop", a.drop, "Nothing to remove."],
                  ["Upgrade", a.upgrade, "No upgrade needed."],
                  ["Later", a.later, "Nothing pending."],
                  ["Already fine", a.fine, "None."],
                ] as Array<[string, string[], string]>
              ).map(([heading, items, emptyText]) => (
                <div key={heading}>
                  <h3 className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {heading}
                  </h3>
                  <ul className="list-disc pl-4 text-sm leading-relaxed">
                    {(items.length ? items : [emptyText]).map((item, i) => (
                      <li
                        key={i}
                        className={items.length ? "mb-2" : "mb-2 list-none -ml-4 text-[var(--text-muted)]"}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {result.handshake && (
              <div className="mt-7 grid grid-cols-1 gap-x-10 gap-y-2 border-t border-[var(--border)] pt-6 font-mono text-sm text-[var(--text-muted)] sm:grid-cols-2 lg:grid-cols-3">
                <p>protocol: <span className="text-[var(--text)]">{result.handshake.protocol ?? "unknown"}</span></p>
                <p>cipher: <span className="text-[var(--text)]">{result.handshake.cipher ?? "unknown"}</span></p>
                <p>key exchange: <span className="text-[var(--text)]">{result.handshake.group ?? "auto"}</span></p>
                <p>certificate: <span className="text-[var(--text)]">{result.certSig || "unknown"}</span></p>
                <p>issuer: <span className="text-[var(--text)]">{result.issuer || "unknown"}</span></p>
                <p>edge: <span className="text-[var(--text)]">{result.edge || "unknown"}</span></p>
              </div>
            )}

            <div className="mt-7 flex justify-end border-t border-[var(--border)] pt-6">
              <button
                type="button"
                onClick={downloadPdf}
                disabled={downloading}
                className="rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
              >
                {downloading ? "Building PDF..." : "Download report"}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
