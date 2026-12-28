// Shared detailed PDF report builder used by the homepage scanner and
// the dashboard. Client-side (jsPDF) so no backend rendering is needed.
import { remediationFor } from "./remediation";
import type { ScanResult } from "./scan";
import { jsPDF } from "jspdf";

interface Assessment {
  grade: "A" | "B" | "C" | "UNKNOWN";
  score: number;
  label: string;
  summary: string;
  drop: string[];
  upgrade: string[];
  later: string[];
  level?: string;
  /** RPC scans: measured facts and what the scan could not determine. */
  evidenceLines?: string[];
  limitations?: string[];
  compliance?: Array<{ framework: string; status: string; failed: string[]; unknown: string[] }>;
  breakdown?: Array<{ check: string; points: number; max: number; note?: string }>;
  fine: string[];
}


function probeText(p: { ok: boolean; measured?: boolean } | undefined, name: string): string {
  if (p?.measured === false && !p.ok) return "not measured";
  return p?.ok ? `${name} accepted` : `${name} rejected`;
}

export interface ReportData {
  id?: string;
  target?: string;
  /** RPC reports: changes the scope wording and criteria text. */
  rpc?: boolean;
  scannedAt?: string;
  versions?: Record<string, { status: string; detail?: string }>;
  handshake?: { ok: boolean; protocol?: string; cipher?: string; group?: string };
  classicalOnly?: { ok: boolean; measured?: boolean };
  hybridOnly?: { ok: boolean; measured?: boolean };
  certSig?: string;
  issuer?: string;
  validTo?: string;
  edge?: string;
  groups?: Record<string, boolean>;
  assessment?: Assessment;
  previous?: { id: string; scannedAt: string; grade: string; score: number } | null;
}

const GRADE_COLORS: Record<string, [number, number, number]> = {
  A: [45, 212, 191],
  B: [251, 191, 36],
  C: [248, 113, 113],
  UNKNOWN: [155, 163, 180],
};

const INK: [number, number, number] = [10, 10, 12];
const MUTED: [number, number, number] = [100, 100, 110];
const BODY: [number, number, number] = [40, 40, 48];

export function buildPdf(data: ReportData): Blob {
  const a = data.assessment!;
  const doc = new jsPDF({ format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const width = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 20;
    }
  };

  const heading = (text: string) => {
    ensureSpace(18);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...INK);
    doc.text(text, margin, y);
    y += 7;
  };

  const bullet = (text: string, indent = 0) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...BODY);
    const lines = doc.splitTextToSize("  -  " + text, width - indent);
    ensureSpace(lines.length * 5 + 2);
    doc.text(lines, margin + indent, y);
    y += lines.length * 5 + 2;
  };

  const keyValue = (key: string, value: string, note?: string) => {
    ensureSpace(11);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(key.toUpperCase(), margin, y);
    doc.setFont("courier", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    const valLines = doc.splitTextToSize(value || "unknown", width - 62);
    doc.text(valLines, margin + 62, y);
    y += Math.max(6, valLines.length * 4.5);
    if (note) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(note, margin + 62, y);
      y += 4.5;
    }
    y += 1.5;
  };

  // ---------- Cover band ----------
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 34, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(244, 244, 246);
  doc.text("PQC Readiness Assessment", margin, 17);
  doc.setFont("courier", "normal");
  doc.setFontSize(10);
  doc.setTextColor(232, 228, 216);
  doc.text("PQCScanX", margin, 25);
  y = 46;

  // ---------- Target and meta ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  doc.text(String(data.target ?? "unknown").replace(/#[0-9a-f]{8}$/, ""), margin, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(
    `Scanned: ${data.scannedAt ?? ""} UTC   |   Report ID: ${data.id ?? "n/a"}`,
    margin,
    y
  );
  y += 11;

  // ---------- Grade ----------
  const [r, g, b] = GRADE_COLORS[a.grade] ?? GRADE_COLORS.UNKNOWN;
  doc.setFillColor(r, g, b);
  doc.rect(margin, y, 34, 24, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...INK);
  doc.text(a.grade, margin + 17, y + 16, { align: "center" });
  doc.setFontSize(14);
  doc.text(a.label, margin + 40, y + 8);
  doc.setFont("courier", "bold");
  doc.setFontSize(12);
  doc.setTextColor(60, 60, 70);
  doc.text(`Score: ${a.score}/100`, margin + 40, y + 17);
  y += 34;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...BODY);
  const summaryLines = doc.splitTextToSize(a.summary, width);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 6 + 8;

  if (a.breakdown?.length) {
    heading(`Score breakdown${a.level ? ` (level ${a.level})` : ""}`);
    for (const r of a.breakdown) {
      bullet(`${r.check}${r.note ? ` - ${r.note}` : ""}: ${r.max ? `${r.points}/${r.max}` : r.points}`);
    }
    y += 4;
  }

  if (a.evidenceLines?.length) {
    heading("Evidence");
    for (const l of a.evidenceLines) bullet(l);
    y += 4;
  }
  if (a.limitations?.length) {
    heading("Scope and limitations");
    for (const l of a.limitations) bullet(l);
    y += 4;
  }

  if (a.compliance?.length) {
    heading("Policy frameworks");
    for (const c of a.compliance) {
      bullet(`${c.framework}: ${c.status.toUpperCase()}`);
      for (const t of c.failed) bullet(`fails: ${t}`, 6);
      for (const t of c.unknown) bullet(`not measured: ${t}`, 6);
    }
    y += 4;
  }

  if ((data as { versions?: unknown }).versions && (data as { handshake?: unknown }).handshake) {
    const fixes = remediationFor(data as unknown as ScanResult);
    if (fixes.length) {
      heading("Appendix: configuration fixes");
      for (const f of fixes) {
        bullet(`${f.title} (${f.stack})`);
        doc.setFont("courier", "normal");
        doc.setFontSize(8);
        for (const line of f.snippet.split("\n")) {
          ensureSpace(5);
          doc.text(line.slice(0, 95), margin + 8, y);
          y += 4;
        }
        y += 3;
      }
    }
  }

  if (data.groups) {
    heading("Key exchange groups");
    for (const [g, ok] of Object.entries(data.groups)) bullet(`${g}: ${ok ? "accepted" : "rejected"}`);
    y += 4;
  }

  // ---------- Previous comparison ----------
  if (data.previous) {
    heading("Comparison with previous scan");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...BODY);
    const prev = data.previous;
    const delta = a.score - prev.score;
    const deltaText =
      delta > 0 ? `Improved by ${delta} points.` : delta < 0 ? `Regressed by ${-delta} points.` : "No change in score.";
    const lines = doc.splitTextToSize(
      `Previous scan (${prev.scannedAt}): grade ${prev.grade}, score ${prev.score}/100. ${deltaText}`,
      width
    );
    ensureSpace(lines.length * 5 + 6);
    doc.text(lines, margin, y);
    y += lines.length * 5 + 6;
  }

  // ---------- Protocol analysis ----------
  heading("TLS protocol analysis");
  const versionEntries = Object.entries(data.versions ?? {});
  const cellW = width / Math.max(versionEntries.length, 1);
  ensureSpace(26);
  let cx = margin;
  for (const [label, v] of versionEntries) {
    const rejected = v.status === "rejected";
    const accepted = v.status === "accepted";
    const isLegacy = label === "TLS 1.0" || label === "TLS 1.1";
    const good = isLegacy ? rejected : accepted;
    const color: [number, number, number] = good
      ? [15, 118, 110]
      : v.status === "unreachable"
        ? [180, 130, 20]
        : v.status === "unmeasured"
          ? [120, 120, 130]
        : [180, 60, 60];
    doc.setDrawColor(220, 220, 224);
    doc.rect(cx, y, cellW, 18);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label, cx + 3, y + 6);
    doc.setFontSize(9);
    doc.setTextColor(...color);
    doc.text(v.status.toUpperCase(), cx + 3, y + 14);
    cx += cellW;
  }
  y += 26;

  // ---------- Evidence ----------
  heading("Evidence");
  keyValue("Protocol", data.handshake?.protocol ?? "unknown", "Default client handshake");
  keyValue("Cipher suite", data.handshake?.cipher ?? "unknown", "Negotiated on TLS 1.3");
  keyValue(
    "Key exchange",
    data.handshake?.group ?? "unknown",
    probeText(data.hybridOnly, "Hybrid-only probe")
  );
  keyValue(
    "Classical probe",
    probeText(data.classicalOnly, "X25519"),
    "Client forced to offer only X25519"
  );
  keyValue(
    "Hybrid probe",
    probeText(data.hybridOnly, "X25519MLKEM768"),
    "Client forced to offer only X25519MLKEM768"
  );
  keyValue("Certificate signature", data.certSig || "unknown", "Read from certificate DER signature OID");
  keyValue("Issuer", data.issuer || "unknown");
  keyValue("Certificate valid to", data.validTo || "unknown");
  keyValue("Edge", data.edge || "unknown", "HTTP response headers");
  y += 4;

  // ---------- Findings ----------
  const findingSection = (title: string, items: string[], color: [number, number, number]) => {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...color);
    doc.text(title, margin, y);
    y += 6;
    if (!items.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...BODY);
      doc.text("  None.", margin, y);
      y += 6;
    }
    for (const item of items) bullet(item);
    y += 3;
  };

  heading("Findings");
  findingSection("DROP", a.drop, [180, 60, 60]);
  findingSection("UPGRADE", a.upgrade, [180, 130, 20]);
  findingSection("LATER", a.later, [90, 100, 115]);
  findingSection("ALREADY FINE", a.fine, [15, 118, 110]);

  // ---------- Remediation roadmap ----------
  ensureSpace(30);
  heading("Remediation roadmap");
  const roadmapItems: Array<[string, string]> = [];
  if (a.drop.length) {
    roadmapItems.push([
      "1. Remove legacy protocols",
      "Disable TLS 1.0 and TLS 1.1 at the host or CDN. Keep TLS 1.2 and TLS 1.3.",
    ]);
  }
  if (a.upgrade.length) {
    roadmapItems.push([
      `${roadmapItems.length + 1}. Apply upgrades`,
      a.upgrade.join(" "),
    ]);
  }
  roadmapItems.push([
    `${roadmapItems.length + 1}. Keep the classical fallback`,
    "Classical X25519 must remain enabled so older clients keep connecting. Removing it is not part of current guidance.",
  ]);
  roadmapItems.push([
    `${roadmapItems.length + 1}. Watch certificates later`,
    "Public CAs do not issue ML-DSA certificates at scale yet. Track CA/Browser Forum work instead of replacing certificates early.",
  ]);
  roadmapItems.push([
    `${roadmapItems.length + 1}. Verify on a schedule`,
    "Re-scan after each change and monitor grade changes over time. Configuration drift silently regresses posture.",
  ]);
  for (const [title, body] of roadmapItems) {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text(title, margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...BODY);
    const lines = doc.splitTextToSize(body, width);
    ensureSpace(lines.length * 4.5 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 5;
  }

  // ---------- Grading criteria ----------
  ensureSpace(40);
  heading("How this grade is computed");
  const criteria = [
    "A - PQC Ready: hybrid X25519MLKEM768 is the default key exchange, TLS 1.3 is accepted, TLS 1.0 and 1.1 are rejected.",
    "B - Partially Ready: modern TLS 1.3 in place, but hybrid key exchange missing or legacy protocols still accepted.",
    "C - Not PQC Ready: classical-only posture or legacy protocol acceptance requiring migration work.",
    "UNKNOWN: the endpoint could not be resolved or did not respond to probes.",
    ...(data.rpc ? ["Cap: an A is held at B when the chain layer is classical or unusual, or the endpoint returns JSON-RPC errors. A B can therefore come from the cap even with ready transport."] : []),
  ];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...BODY);
  for (const c of criteria) {
    const lines = doc.splitTextToSize(c, width);
    ensureSpace(lines.length * 4.5 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 2;
  }

  // ---------- Scope note ----------
  ensureSpace(26);
  doc.setFillColor(245, 246, 248);
  doc.rect(margin, y - 4, width, 24, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("SCOPE NOTE", margin + 4, y + 3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...BODY);
  const scopeLines = doc.splitTextToSize(
    (data.rpc ? "This assessment covers the endpoint's HTTPS transport plus public chain-layer evidence (signatures in sampled transactions). " : "This assessment covers the public HTTPS handshake only. ") + `Hybrid key exchange on the public edge is one layer of PQC readiness - it does not make a domain completely quantum-safe. Certificates, internal services, VPNs, SSH and stored data require separate evaluation.`,
    width - 8
  );
  doc.text(scopeLines, margin + 4, y + 8);

  // ---------- Footers ----------
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 158);
    doc.text(
      `PQCScanX - ${data.rpc ? "RPC endpoint assessment" : "public HTTPS handshake only"}. Page ${page} of ${total}`,
      pageW / 2,
      290,
      { align: "center" }
    );
  }

  return doc.output("blob");
}
