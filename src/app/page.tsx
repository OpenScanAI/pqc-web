import Scanner from "@/components/scanner";

const ROADMAP = [
  {
    icon: "x",
    wide: true,
    title: "Drop TLS 1.0 and 1.1",
    body: "Both protocols are deprecated, weak, and block post-quantum negotiation. Disable them at the host or CDN.",
  },
  {
    icon: "plus",
    title: "Enable TLS 1.3",
    body: "TLS 1.3 is required for modern key exchange and the fastest path to hybrid PQC groups.",
  },
  {
    icon: "shield",
    title: "Turn on X25519MLKEM768",
    body: "Prefer the hybrid group that combines classical X25519 with ML-KEM-768. Keep plain X25519 as a fallback for older clients.",
  },
  {
    icon: "clock",
    wide: true,
    title: "Wait for ML-DSA certificates",
    body: "Public CAs do not generally issue post-quantum signatures yet. Monitor standards, but do not replace working certificates early.",
  },
];

const CHECKS: Array<[string, string]> = [
  ["Protocol versions", "Reports whether TLS 1.0, 1.1, 1.2, and 1.3 are accepted, rejected, or unreachable."],
  ["Negotiated cipher and group", "Shows the cipher suite and whether the key exchange is classical, hybrid, or post-quantum."],
  ["Forced-group probes", "Tests X25519-only and X25519MLKEM768-only to see what the server really supports."],
  ["Certificate signature", "Reads the cert signature algorithm so you know whether it is still RSA or ECDSA."],
  ["Edge detection", "Identifies Cloudflare, Netlify, or other front ends so you know where to change settings."],
  ["Action lists", "Outputs Drop, Upgrade, Later, and Already fine lists, plus a PDF assessment report."],
];

function Icon({ name }: { name: string }) {
  const cls = "w-[22px] h-[22px]";
  switch (name) {
    case "x":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case "plus":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 2v20M2 12h20" />
        </svg>
      );
    case "shield":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      );
  }
}

function CertMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="2" y="10" width="24" height="12" rx="2" />
      <path d="M8 16h6M8 20h4" strokeLinecap="round" />
      <circle cx="20" cy="16" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[rgba(11,13,16,0.82)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-6">
          <a href="#" className="flex items-center gap-2.5 font-bold text-[var(--text)]">
            <span className="text-[var(--accent)]"><CertMark /></span>
            <span>tls-pq-check</span>
          </a>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
            <a href="#demo" className="text-sm text-[var(--text-muted)] hover:text-[var(--text)]">Assess</a>
            <a href="#roadmap" className="text-sm text-[var(--text-muted)] hover:text-[var(--text)]">Roadmap</a>
            <a href="#checks" className="text-sm text-[var(--text-muted)] hover:text-[var(--text)]">What it checks</a>
            <a
              href="https://github.com/Tarzelf/tls-pq-check"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-[1160px] grid-cols-1 items-center gap-12 px-6 py-16 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">
              Post-quantum readiness, graded
            </h1>
            <p className="mt-5 max-w-[55ch] text-lg text-[var(--text-muted)]">
              Enter a domain. The platform probes its public TLS handshake, grades PQC readiness, and hands you the fix list.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <a
                href="#demo"
                className="rounded-lg bg-[var(--accent)] px-5 py-3 font-semibold text-[#041f1c] transition hover:bg-[#5eead4]"
              >
                Try the demo
              </a>
              <a
                href="https://github.com/Tarzelf/tls-pq-check"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-[var(--border)] px-5 py-3 font-semibold text-[var(--text)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                View on GitHub
              </a>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xl">
            <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-soft)] px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-1.5 text-xs text-[var(--text-muted)]">bash</span>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap p-5 font-mono text-[13px] leading-relaxed text-slate-200">
{`$ python3 tls_pq_check.py example.com

Site: example.com:443
Protocols:
  TLS 1.0: rejected
  TLS 1.1: rejected
  TLS 1.2: accepted
  TLS 1.3: accepted

Handshake (default client):
  protocol: TLSv1.3
  cipher: TLS_AES_256_GCM_SHA384
  key exchange: X25519MLKEM768

Upgrade:
  - No upgrade needed on the public HTTPS handshake.

Already fine:
  - TLS 1.3 is accepted.
  - Default handshake used hybrid post-quantum key exchange.`}
            </pre>
          </div>
        </section>

        <section className="mx-auto max-w-[760px] px-6 py-20 text-center">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Why this matters now</h2>
          <p className="mt-4 text-[var(--text-muted)]">
            Quantum computers will eventually break RSA and elliptic-curve cryptography. Harvest now, decrypt later attacks mean data you protect today could be exposed years from now. The good news: modern TLS can already negotiate hybrid post-quantum key exchange, and you can turn it on today without waiting for new certificates.
          </p>
        </section>

        <Scanner />

        <section id="roadmap" className="mx-auto max-w-[1160px] px-6 py-20">
          <div className="mx-auto mb-12 max-w-[640px] text-center">
            <h2 className="text-2xl font-bold tracking-tight md:text-4xl">The PQC-safe brainstorm</h2>
            <p className="mt-3.5 text-[var(--text-muted)]">Four practical moves every public HTTPS endpoint should make.</p>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {ROADMAP.map((card) => (
              <article
                key={card.title}
                className={`rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-7 transition hover:-translate-y-0.5 hover:border-[rgba(45,212,191,0.35)] ${card.wide ? "md:col-span-2" : ""}`}
              >
                <div className="mb-4 flex h-[42px] w-[42px] items-center justify-center rounded-lg bg-[rgba(45,212,191,0.1)] text-[var(--accent)]">
                  <Icon name={card.icon} />
                </div>
                <h3 className="mb-2.5 text-lg font-semibold">{card.title}</h3>
                <p className="text-sm text-[var(--text-muted)]">{card.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="checks" className="bg-[var(--bg-elevated)]">
          <div className="mx-auto max-w-[1160px] px-6 py-20">
            <div className="mx-auto mb-12 max-w-[640px] text-center">
              <h2 className="text-2xl font-bold tracking-tight md:text-4xl">What the assessment reports</h2>
              <p className="mt-3.5 text-[var(--text-muted)]">Every scan probes the live handshake and turns the result into a grade plus concrete actions.</p>
            </div>
            <dl className="grid grid-cols-1 md:grid-cols-2">
              {CHECKS.map(([term, desc], i) => (
                <div
                  key={term}
                  className={`border-b border-[var(--border)] px-8 py-7 ${i % 2 === 0 ? "md:border-r md:border-l" : ""} ${i < 2 ? "md:border-t" : ""} border-l`}
                >
                  <dt className="mb-1.5 font-semibold">{term}</dt>
                  <dd className="text-sm text-[var(--text-muted)]">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-[760px] px-6 py-20 text-center">
          <h2 className="text-2xl font-bold tracking-tight md:text-4xl">Assess your own domains</h2>
          <p className="mt-3.5 text-[var(--text-muted)]">
            The scan engine is the open-source tls-pq-check script. Clone it to audit hosts in bulk from your own machines.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3.5">
            <a
              href="https://github.com/Tarzelf/tls-pq-check"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-[var(--accent)] px-5 py-3 font-semibold text-[#041f1c] transition hover:bg-[#5eead4]"
            >
              View on GitHub
            </a>
            <a
              href="#demo"
              className="rounded-lg border border-[var(--border)] px-5 py-3 font-semibold text-[var(--text)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Try the demo
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-4 px-6 py-10 text-sm text-[var(--text-muted)] md:flex-row md:justify-between">
          <p>
            Made to showcase the{" "}
            <a
              href="https://github.com/Tarzelf/tls-pq-check"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)]"
            >
              tls-pq-check
            </a>{" "}
            project.
          </p>
          <p>This site is informational. The scan checks only the public HTTPS handshake.</p>
        </div>
      </footer>
    </div>
  );
}
