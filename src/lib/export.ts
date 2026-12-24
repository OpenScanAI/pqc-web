// Export a stored scan payload (scan fields + assessment) as SARIF 2.1.0,
// CSV or standalone HTML. Pure functions; the route picks the format.
import type { StoredPayload } from "./diff";
import { findingCodes, type FindingCode } from "./remediation";

export const RULE_IDS: Record<FindingCode | "CERT_CLASSICAL", { id: string; text: string; level: "error" | "warning" | "note" }> = {
  LEGACY_TLS10: { id: "PQA001", text: "TLS 1.0 is still accepted.", level: "error" },
  LEGACY_TLS11: { id: "PQA002", text: "TLS 1.1 is still accepted.", level: "error" },
  TLS13_MISSING: { id: "PQA006", text: "TLS 1.3 was not accepted.", level: "warning" },
  PQ_KEX_NOT_DEFAULT: { id: "PQA008", text: "Hybrid post-quantum key exchange is supported but not the default.", level: "warning" },
  PQ_KEX_MISSING: { id: "PQA009", text: "No hybrid post-quantum key exchange was negotiated.", level: "warning" },
  CERT_CLASSICAL: { id: "PQA011", text: "The certificate signature is classical (RSA or ECDSA).", level: "note" },
};

function presentFindings(p: StoredPayload) {
  const f = findingCodes(p).map((c) => RULE_IDS[c]);
  if (/rsa|ecdsa/i.test(p.certSig) && !/ml-dsa|slh-dsa/i.test(p.certSig)) f.push(RULE_IDS.CERT_CLASSICAL);
  return f;
}

export function toSarif(p: StoredPayload) {
  const rules = Object.values(RULE_IDS).map((r) => ({ id: r.id, shortDescription: { text: r.text }, defaultConfiguration: { level: r.level } }));
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: { driver: { name: "PQCScanX", informationUri: "https://pq.openscan.ai", rules } },
        results: presentFindings(p).map((r) => ({
          ruleId: r.id,
          level: r.level,
          message: { text: `${r.text} (${p.target}, grade ${p.assessment.grade})` },
          locations: [{ physicalLocation: { artifactLocation: { uri: `https://${p.target.replace(/:443$/, "")}` } } }],
        })),
      },
    ],
  };
}

const csvCell = (v: unknown) => {
  let s = String(v ?? "");
  // Neutralise spreadsheet formulas in target-controlled text.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(p: StoredPayload): string {
  const rows: Array<[string, string, string]> = [["check", "status", "detail"]];
  for (const [v, r] of Object.entries(p.versions)) rows.push([v, r.status, r.detail ?? ""]);
  rows.push(["Default key exchange group", p.handshake.ok ? "ok" : "failed", p.handshake.group ?? ""]);
  for (const [g, ok] of Object.entries(p.groups ?? {})) rows.push([`Group ${g}`, ok ? "accepted" : "rejected", ""]);
  rows.push(["Certificate signature", p.certSig ? "read" : "not measured", p.certSig]);
  for (const c of p.assessment.compliance ?? []) rows.push([c.framework, c.status, [...c.failed, ...c.unknown].join("; ")]);
  for (const f of presentFindings(p)) rows.push([f.id, "finding", f.text]);
  rows.push(["Grade", p.assessment.grade, `score ${p.assessment.score}`]);
  return rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function toHtml(p: StoredPayload): string {
  const a = p.assessment;
  const list = (t: string, items: string[]) =>
    items.length ? `<h2>${t}</h2><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>PQC report: ${esc(p.target)} (${esc(a.grade)})</title>
<style>body{font:15px/1.5 system-ui;max-width:760px;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%}td,th{border-top:1px solid #ddd;padding:.3rem .5rem;text-align:left}.g{font-size:3rem;font-weight:700}</style></head><body>
<h1>${esc(p.target)}</h1><p class="g">${esc(a.grade)} <small>${esc(a.score)}/100 · ${esc(a.label)}</small></p><p>${esc(a.summary)}</p>
${list("Turn off", a.drop)}${list("Upgrade", a.upgrade)}${list("Later", a.later)}${list("Already fine", a.fine)}
<h2>TLS versions</h2><table>${Object.entries(p.versions).map(([v, r]) => `<tr><td>${esc(v)}</td><td>${esc(r.status)}</td></tr>`).join("")}</table>
<p>Default key exchange: ${esc(p.handshake.group ?? "unknown")}. Scanned ${esc((p as { scannedAt?: string }).scannedAt ?? "")}.</p>
</body></html>`;
}
