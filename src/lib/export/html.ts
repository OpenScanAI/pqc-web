import { findingsFromAssessment, type ExportInput } from "./codes";

export function toHtml(input: ExportInput): string {
  const a = input.assessment;
  const findings = findingsFromAssessment(a);
  const target = input.target ?? "unknown";
  const scannedAt = input.scannedAt ? new Date(input.scannedAt).toUTCString() : "unknown";

  const section = (title: string, items: string[], color: string) => {
    const list = items.length
      ? `<ul class="list">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`
      : `<p>None.</p>`;
    return `<section><h3 style="color:${color}">${escapeHtml(title)}</h3>${list}</section>`;
  };

  const versionRows = Object.entries(input.scan.versions)
    .map(([label, v]) => {
      const detail = v.detail ? ` (${escapeHtml(v.detail)})` : "";
      return `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(v.status)}${detail}</td></tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>PQCScanX Report – ${escapeHtml(target)}</title>
<style>
  body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; color: #1f2328; background: #fff; }
  h1 { font-size: 1.8rem; margin-bottom: 0.2rem; }
  .meta { color: #656d76; font-size: 0.9rem; margin-bottom: 1.5rem; }
  .grade { display: inline-flex; align-items: center; justify-content: center; width: 64px; height: 64px; border-radius: 12px; font-size: 2rem; font-weight: 800; margin-bottom: 1rem; }
  .grade-a { background: #d1fae5; color: #065f46; }
  .grade-b { background: #fef3c7; color: #92400e; }
  .grade-c { background: #fee2e2; color: #991b1b; }
  .grade-unknown { background: #f3f4f6; color: #4b5563; }
  section { margin: 1.5rem 0; }
  h2 { font-size: 1.25rem; border-bottom: 1px solid #d0d7de; padding-bottom: 0.4rem; }
  h3 { font-size: 1rem; margin: 1rem 0 0.4rem; text-transform: uppercase; letter-spacing: 0.05em; }
  .list { padding-left: 1.2rem; }
  .list li { margin-bottom: 0.4rem; }
  table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
  th, td { text-align: left; padding: 0.5rem; border-bottom: 1px solid #d0d7de; }
  th { background: #f6f8fa; }
  .scope { font-size: 0.85rem; color: #656d76; border-top: 1px solid #d0d7de; padding-top: 1rem; margin-top: 2rem; }
</style>
</head>
<body>
  <h1>PQC Readiness Assessment</h1>
  <p class="meta">${escapeHtml(target)} · ${scannedAt} · Report ID ${escapeHtml(input.id ?? "n/a")}</p>

  <div class="grade grade-${a.grade.toLowerCase()}">${a.grade}</div>
  <h2>${escapeHtml(a.label)} <span style="font-weight:400">— ${a.score}/100</span></h2>
  <p>${escapeHtml(a.summary)}</p>

  <section>
    <h2>TLS protocol analysis</h2>
    <table>
      <thead><tr><th>Version</th><th>Status</th></tr></thead>
      <tbody>${versionRows}</tbody>
    </table>
  </section>

  <section>
    <h2>Evidence</h2>
    <table>
      <tbody>
        <tr><td>Protocol</td><td>${escapeHtml(input.scan.handshake.protocol ?? "unknown")}</td></tr>
        <tr><td>Cipher suite</td><td>${escapeHtml(input.scan.handshake.cipher ?? "unknown")}</td></tr>
        <tr><td>Key exchange</td><td>${escapeHtml(input.scan.handshake.group ?? "unknown")}</td></tr>
        <tr><td>Certificate signature</td><td>${escapeHtml(input.scan.certSig || "unknown")}</td></tr>
        <tr><td>Issuer</td><td>${escapeHtml(input.scan.issuer || "unknown")}</td></tr>
        <tr><td>Valid to</td><td>${escapeHtml(input.scan.validTo || "unknown")}</td></tr>
        <tr><td>Edge</td><td>${escapeHtml(input.scan.edge || "unknown")}</td></tr>
      </tbody>
    </table>
  </section>

  <section>
    <h2>Findings</h2>
    ${section("Drop", a.drop, "#dc2626")}
    ${section("Upgrade", a.upgrade, "#ea580c")}
    ${section("Later", a.later, "#4b5563")}
    ${section("Already fine", a.fine, "#059669")}
  </section>

  <section>
    <h2>Rule summary</h2>
    <table>
      <thead><tr><th>Rule</th><th>Category</th><th>Level</th><th>Message</th></tr></thead>
      <tbody>
        ${findings
          .map(
            (f) =>
              `<tr><td>${f.ruleId}</td><td>${f.category}</td><td>${f.level}</td><td>${escapeHtml(f.message)}</td></tr>`
          )
          .join("")}
      </tbody>
    </table>
  </section>

  <p class="scope">
    Scope note: this assessment covers the public TLS handshake only. Hybrid key exchange on the public edge
    is one layer of post-quantum readiness — it does not make a domain fully quantum-safe. Certificates,
    internal services, VPNs, SSH and stored data require separate evaluation.
  </p>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
