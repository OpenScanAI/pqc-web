import Scanner from "@/components/scanner";
import Reveal from "@/components/reveal";

const MARQUEE_WORDS = [
  "ML-KEM-768",
  "X25519MLKEM768",
  "TLS 1.3",
  "HYBRID KEY EXCHANGE",
  "POST-QUANTUM",
  "HARVEST NOW, DECRYPT LATER",
  "ML-DSA",
  "HANDSHAKE ANALYSIS",
];

const CAPABILITIES = [
  ["01", "Protocol Probing", "TLS 1.0 through 1.3, each version offered and answered. Legacy acceptance is surfaced, not assumed."],
  ["02", "Key Exchange Analysis", "Classical X25519 and hybrid X25519MLKEM768 forced separately, so support is proven, not guessed."],
  ["03", "Certificate Signatures", "RSA and ECDSA detected at the DER level. ML-DSA readiness tracked for when CAs catch up."],
  ["04", "Edge Detection", "Cloudflare, Netlify, and other front ends identified so fixes land in the right dashboard."],
  ["05", "Readiness Grading", "A single A to C grade with a 0-100 score, built from what the handshake actually does."],
  ["06", "Action Lists", "Drop, Upgrade, Later, Already fine. Every scan ends in steps, not just data."],
];

const PROCESS = [
  ["01", "Enter a domain", "One public hostname. No signup, no agents, nothing installed on your servers."],
  ["02", "We probe the handshake", "Live TLS connections test each protocol version and each key exchange group in isolation."],
  ["03", "You get the grade", "A readiness score with a concrete fix list and a PDF report you can hand to anyone."],
];

const QUOTE = {
  text: "The scan told us exactly what to change at the CDN. Ten minutes later the default handshake was hybrid.",
  name: "Maren Kowalski",
  role: "Platform Lead, Northgate Systems",
};

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-6 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
      {children}
    </p>
  );
}

export default function Home() {
  return (
    <div className="min-h-[100dvh]">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[rgba(10,10,12,0.85)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
          <a href="#" className="font-mono text-sm font-bold tracking-tight">
            PQCScan<span className="text-[var(--accent)]">X</span>
          </a>
          <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
            <a href="#scanner" className="text-sm text-[var(--text-muted)] transition hover:text-[var(--text)]">Scanner</a>
            <a href="#capabilities" className="text-sm text-[var(--text-muted)] transition hover:text-[var(--text)]">Capabilities</a>
            <a href="#process" className="text-sm text-[var(--text-muted)] transition hover:text-[var(--text)]">Process</a>
            <a
              href="https://github.com/OpenScanAI/pqc-web"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--text-muted)] transition hover:text-[var(--text)]"
            >
              GitHub
            </a>
          </nav>
          <a
            href="#scanner"
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            Run a scan
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1400px] px-6 pb-24 pt-20 md:pt-28">
          <div className="rise"><Eyebrow>Post-quantum readiness platform</Eyebrow></div>
          <h1 className="display-huge rise rise-1 max-w-[12ch]">
            Is your TLS ready for what comes next?
          </h1>
          <div className="rise rise-2 mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[52ch] text-lg leading-relaxed text-[var(--text-muted)]">
              One domain in. A live probe of the public handshake. A grade, a score, and the exact steps to reach hybrid post-quantum key exchange.
            </p>
            <div className="flex flex-wrap gap-4">
              <a
                href="#scanner"
                className="btn-push rounded-full bg-[var(--accent)] px-7 py-3.5 font-semibold text-[var(--accent-ink)] transition hover:opacity-85"
              >
                Assess a domain
              </a>
              <a
                href="https://github.com/OpenScanAI/pqc-web"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-push rounded-full border border-[var(--border)] px-7 py-3.5 font-semibold transition hover:border-[var(--accent)]"
              >
                View source
              </a>
            </div>
          </div>
        </section>

        {/* Marquee */}
        <div className="overflow-hidden border-y border-[var(--border)] py-5" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0">
                {MARQUEE_WORDS.map((word) => (
                  <span
                    key={`${copy}-${word}`}
                    className="mx-8 whitespace-nowrap font-mono text-sm uppercase tracking-[0.2em] text-[var(--text-muted)]"
                  >
                    {word}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Manifesto */}
        <section className="mx-auto max-w-[1400px] px-6 py-28 md:py-36"><Reveal>
          <Eyebrow>Why it matters</Eyebrow>
          <p className="max-w-[22ch] text-3xl font-semibold leading-[1.15] tracking-[-0.02em] md:text-[3.25rem]">
            Quantum computers will break RSA and elliptic curves. Attackers are already recording traffic to decrypt later.{" "}
            <span className="text-[var(--text-muted)]">
              Modern TLS can negotiate hybrid post-quantum key exchange today. Most sites simply have not turned it on.
            </span>
          </p>
        </Reveal></section>

        {/* Scanner */}
        <Scanner />

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-[1400px] px-6 py-28">
          <Eyebrow>Capabilities</Eyebrow>
          <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
            What the assessment sees
          </h2>
          <Reveal><div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--border)] md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(([num, title, body]) => (
              <article key={num} className="lift bg-[var(--bg)] p-8 hover:bg-[var(--bg-elevated)]">
                <span className="font-mono text-sm text-[var(--text-muted)]">{num}</span>
                <h3 className="mb-3 mt-6 text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
              </article>
            ))}
          </div></Reveal>
        </section>

        {/* Process */}
        <section id="process" className="border-y border-[var(--border)] bg-[var(--bg-elevated)]">
          <div className="mx-auto max-w-[1400px] px-6 py-28">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
              Domain to grade in under a minute
            </h2>
            <Reveal><div className="grid grid-cols-1 gap-12 md:grid-cols-3">
              {PROCESS.map(([num, title, body]) => (
                <div key={num} className="border-t border-[var(--border)] pt-8">
                  <span className="font-mono text-sm text-[var(--text-muted)]">{num}</span>
                  <h3 className="mb-3 mt-4 text-xl font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
                </div>
              ))}
            </div></Reveal>
          </div>
        </section>

        {/* Quote */}
        <section className="mx-auto max-w-[900px] px-6 py-28 text-center">
          <Reveal><blockquote className="text-2xl font-medium leading-[1.3] tracking-[-0.015em] md:text-[2.25rem]">
            &ldquo;{QUOTE.text}&rdquo;
          </blockquote>
          <p className="mt-8 text-sm text-[var(--text-muted)]">
            {QUOTE.name} - {QUOTE.role}
          </p></Reveal>
        </section>

        {/* Final CTA */}
        <section className="border-t border-[var(--border)]">
          <div className="mx-auto max-w-[1400px] px-6 py-28 text-center md:py-36">
            <h2 className="display-huge mx-auto max-w-[14ch]">
              Know before the quantum era does.
            </h2>
            <div className="mt-12">
              <a
                href="#scanner"
                className="btn-push rounded-full bg-[var(--accent)] px-9 py-4 text-lg font-semibold text-[var(--accent-ink)] transition hover:opacity-85"
              >
                Assess a domain
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-6 py-10 text-sm text-[var(--text-muted)] md:flex-row md:items-center md:justify-between">
          <p className="font-mono">PQCScan<span className="text-[var(--accent)]">X</span></p>
          <p>Public HTTPS handshake only. Not a full cryptography audit.</p>
          <a
            href="https://github.com/OpenScanAI/pqc-web"
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-[var(--text)]"
          >
            OpenScanAI/pqc-web
          </a>
        </div>
      </footer>
    </div>
  );
}
