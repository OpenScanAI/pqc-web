import Nav from "@/components/nav";
import Footer from "@/components/footer";

export const metadata = { title: "API - PQCScanX" };

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-slate-300">
      {children}
    </pre>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
      <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

export default function DevelopersPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[900px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          Developer portal
        </p>
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          Integrate the scanner
        </h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          API, CLI, methodology and integration notes. Everything below matches what this deployment actually runs.
        </p>

        <div className="space-y-8">
          <Section id="api" title="REST API">
            <p className="mb-3 text-sm text-[var(--text-muted)]">
              Scan a domain. Rate limited to 6 requests per minute per client. Private and reserved addresses are refused.
            </p>
            <Code>{`POST /api/scan
Content-Type: application/json

{ "domain": "example.com" }`}</Code>
            <p className="mb-3 mt-5 text-sm text-[var(--text-muted)]">Response (truncated):</p>
            <Code>{`{
  "ok": true,
  "id": "a1b2c3d4e5",
  "target": "example.com:443",
  "scannedAt": "2026-01-01T00:00:00.000Z",
  "versions": { "TLS 1.0": { "status": "rejected" }, ... },
  "handshake": { "ok": true, "protocol": "TLSv1.3", "cipher": "...", "group": "X25519MLKEM768" },
  "classicalOnly": { "ok": true },
  "hybridOnly": { "ok": true },
  "certSig": "ecdsa-with-SHA256",
  "issuer": "Google Trust Services",
  "validTo": "...",
  "edge": "Cloudflare",
  "assessment": { "grade": "A", "score": 100, "label": "PQC Ready",
                  "summary": "...", "drop": [], "upgrade": [], "later": [], "fine": [] },
  "previous": null
}`}</Code>
            <p className="mb-3 mt-5 text-sm text-[var(--text-muted)]">History endpoints:</p>
            <Code>{`GET /api/history              -> recent scans (all targets)
GET /api/history?target=...   -> scans for one target
GET /api/history/{id}         -> full stored scan`}</Code>
          </Section>

          <Section id="cli" title="CLI usage">
            <p className="mb-3 text-sm text-[var(--text-muted)]">
              The original Python engine runs standalone for bulk audits on your own machines.
            </p>
            <Code>{`# Requires Python 3 and a recent OpenSSL
python3 tls_pq_check.py example.com other-domain.com`}</Code>
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              Source:{" "}
              <a href="https://github.com/Tarzelf/tls-pq-check" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline">
                github.com/Tarzelf/tls-pq-check
              </a>
            </p>
          </Section>

          <Section id="methodology" title="Scanner methodology">
            <ul className="list-disc pl-4 text-sm leading-relaxed text-[var(--text-muted)]">
              <li className="mb-2">Each TLS version (1.0, 1.1, 1.2, 1.3) is offered in isolation and the server response recorded as accepted, rejected or unreachable.</li>
              <li className="mb-2">A default TLS 1.3 handshake captures the negotiated protocol and cipher suite.</li>
              <li className="mb-2">Two forced probes isolate key exchange: one client offering only X25519, one offering only X25519MLKEM768. If the hybrid-only probe succeeds, the default handshake is inferred to negotiate the hybrid group, since TLS 1.3 servers select the strongest mutually supported group.</li>
              <li className="mb-2">The certificate signature algorithm is read from the certificate DER signature OID.</li>
              <li className="mb-2">Edge detection reads HTTP response headers (cf-ray, server, x-nf-request-id).</li>
              <li className="mb-2">Score (0-100): hybrid PQ key exchange 40 (20 if supported but not default), TLS 1.3 accepted 30, TLS 1.0 rejected 15, TLS 1.1 rejected 15. Checks that could not be measured are left out and the rest rescaled to 100; the breakdown always sums to the score.</li>
              <li className="mb-2">Readiness level: L0 endpoint did not answer, L1 legacy TLS accepted or no TLS 1.3, L2 modern TLS with classical key exchange, L3 hybrid supported but not default, L4 hybrid default with legacy off.</li>
              <li className="mb-2">RPC endpoints: UNKNOWN (L0) when no JSON-RPC family answers. An A is capped at B (score at most 89, level L3) when the chain-layer verdict is classical or unusual, or the node returns JSON-RPC errors.</li>
              <li className="mb-2">Grading (grade letters are unchanged; these rules are the caps): A = hybrid default, TLS 1.3 on, legacy off. B = modern TLS but hybrid missing or legacy on. C = classical-only posture with migration work required.</li>
            </ul>
          </Section>

          <Section id="qsafe" title="PQ Chain Scorecard API and MCP">
            <p className="mb-3 text-sm text-[var(--text-muted)]">
              Blockchain quantum-readiness scores, ordered by PQ score. Filters: <code>chain</code> (id), <code>tier</code>{" "}
              (quantum-ready, hardening, at-risk, critical) and <code>search</code>.
            </p>
            <Code>{`GET /api/qsafe
GET /api/qsafe?chain=xdc
GET /api/qsafe?tier=at-risk`}</Code>
            <p className="mb-3 mt-5 text-sm text-[var(--text-muted)]">
              The MCP endpoint (<code>POST /mcp</code>, JSON-RPC) exposes <code>get_qsafe_index</code> (optional{" "}
              <code>tier</code>) and <code>get_chain_score</code> (<code>chain</code> id or name):
            </p>
            <Code>{`{ "jsonrpc": "2.0", "id": 1, "method": "tools/call",
  "params": { "name": "get_chain_score", "arguments": { "chain": "ethereum" } } }`}</Code>
          </Section>

          <Section id="integration" title="Integration example">
            <Code>{`// Scan from a CI job (Node 18+)
const res = await fetch("https://your-host/api/scan", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ domain: process.env.SITE_DOMAIN }),
});
const data = await res.json();
if (!data.ok) throw new Error(data.error);
if (data.assessment.grade === "C") {
  console.error("Domain is not PQC ready:", data.assessment.summary);
  process.exit(1);
}`}</Code>
          </Section>

          <Section id="tls-config" title="Supported TLS configurations">
            <ul className="list-disc pl-4 text-sm leading-relaxed text-[var(--text-muted)]">
              <li className="mb-2">TLS 1.3 with X25519MLKEM768 - target state, grade A posture.</li>
              <li className="mb-2">TLS 1.3 with classical X25519 only - supported, grade B posture.</li>
              <li className="mb-2">TLS 1.2 endpoints - detected and flagged for upgrade.</li>
              <li className="mb-2">Custom ports supported via host:port targets.</li>
            </ul>
          </Section>

          

          <Section id="github-action" title="GitHub Action">
            <p className="mb-3 text-sm text-[var(--text-muted)]">
              Block merges when a domain falls below a minimum PQC readiness score.
            </p>
            <Code>{`- name: PQCScanX TLS gate
  uses: OpenScanAI/pqc-web/action@main
  with:
    hosts: |
      example.com
      api.example.com
    min-score: 80
    api-url: https://pq.openscan.ai`}</Code>
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              The action scans each host, writes a summary table to the job summary, and exits with a non-zero status if any host scores below the threshold.
            </p>
          </Section>

          <Section id="repo" title="Source">
            <a
              href="https://github.com/OpenScanAI/pqc-web"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              github.com/OpenScanAI/pqc-web
            </a>
          </Section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
