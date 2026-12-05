import Link from "next/link";
import Nav from "@/components/nav";
import Footer from "@/components/footer";
import Reveal from "@/components/reveal";
import QsafeWidget from "@/components/qsafe-widget";
import { INTEL_ENTRIES } from "@/lib/intelligence";
import { ALGORITHMS } from "@/lib/algorithms";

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

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-6 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
      {children}
    </p>
  );
}

export default function Home() {
  const latestIntel = [...INTEL_ENTRIES]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const featuredAlgs = ALGORITHMS.filter((a) =>
    ["ml-kem", "ml-dsa", "x25519mlkem768"].includes(a.slug)
  );

  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1400px] px-6 pb-24 pt-20 md:pt-28">
          <div className="rise"><Eyebrow>Post-quantum readiness platform</Eyebrow></div>
          <h1 className="display-huge rise rise-1 max-w-[12ch]">
            Is your <span className="accent-text">TLS</span> ready for what comes next?
          </h1>
          <div className="rise rise-2 mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[52ch] text-lg leading-relaxed text-[var(--text-muted)]">
              One domain in. A live probe of the public handshake. A grade, a score, and the exact steps to reach hybrid post-quantum key exchange.
            </p>
            <div className="flex flex-wrap gap-4">
              <a
                href="/dashboard"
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

        {/* PQ Chain Scorecard widget */}
        <section className="mx-auto max-w-[1400px] px-6 pb-12">
          <QsafeWidget />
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
        <section className="mx-auto max-w-[1400px] px-6 py-28 md:py-36">
          <Reveal>
            <Eyebrow>Why it matters</Eyebrow>
            <p className="max-w-[26ch] text-2xl font-semibold leading-[1.25] tracking-[-0.015em] md:text-[2rem]">
              Quantum computers will break RSA and elliptic curves. Attackers are already recording traffic to decrypt later.{" "}
              <span className="text-[var(--text-muted)]">
                Modern TLS can negotiate hybrid post-quantum key exchange today. Most sites simply have not turned it on.
              </span>
            </p>
          </Reveal>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-[1400px] px-6 py-28">
          <Eyebrow>Capabilities</Eyebrow>
          <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
            What the assessment sees
          </h2>
          <Reveal>
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--border)] md:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map(([num, title, body]) => (
                <article key={num} className="lift bg-[var(--bg)] p-8 hover:bg-[var(--bg-elevated)]">
                  <span className="font-mono text-sm text-[var(--accent)]">{num}</span>
                  <h3 className="mb-3 mt-6 text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </section>

        {/* Process */}
        <section id="process" className="border-y border-[var(--border)] bg-[var(--bg-elevated)]">
          <div className="mx-auto max-w-[1400px] px-6 py-28">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
              Domain to grade in under a minute
            </h2>
            <Reveal>
              <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
                {PROCESS.map(([num, title, body]) => (
                  <div key={num} className="border-t border-[var(--border)] pt-8">
                    <span className="font-mono text-sm text-[var(--accent)]">{num}</span>
                    <h3 className="mb-3 mt-4 text-xl font-semibold tracking-[-0.01em]">{title}</h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Algorithms preview */}
        <section className="mx-auto max-w-[1400px] px-6 py-28">
          <Eyebrow>Algorithms</Eyebrow>
          <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
            The standards behind the grade
          </h2>
          <Reveal>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {featuredAlgs.map((alg) => (
                <Link
                  key={alg.slug}
                  href={`/algorithms/${alg.slug}`}
                  className="lift rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-7 hover:border-[var(--accent)]"
                >
                  {alg.standard && (
                    <span className="rounded-full border border-[var(--border)] px-3 py-0.5 font-mono text-xs text-[var(--text-muted)]">
                      {alg.standard}
                    </span>
                  )}
                  <h3 className="mb-2 mt-4 text-lg font-semibold tracking-[-0.01em]">{alg.name}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">{alg.tagline}</p>
                </Link>
              ))}
            </div>
            <Link href="/algorithms" className="mt-6 inline-block text-sm text-[var(--accent)] hover:underline">
              Browse all algorithms
            </Link>
          </Reveal>
        </section>

        {/* Intelligence preview */}
        <section className="border-y border-[var(--border)] bg-[var(--bg-elevated)]">
          <div className="mx-auto max-w-[1400px] px-6 py-28">
            <Eyebrow>Latest intelligence</Eyebrow>
            <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
              Signals worth watching
            </h2>
            <Reveal>
              <div className="space-y-4">
                {latestIntel.map((entry) => (
                  <article key={entry.id} className="lift rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs text-[var(--text-muted)]">{entry.date}</span>
                      <span className="rounded-full border border-[var(--border)] px-3 py-0.5 text-xs text-[var(--text-muted)]">
                        {entry.category}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold tracking-[-0.01em]">{entry.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{entry.summary}</p>
                  </article>
                ))}
              </div>
              <Link href="/intelligence" className="mt-6 inline-block text-sm text-[var(--accent)] hover:underline">
                Open the full intelligence feed
              </Link>
            </Reveal>
          </div>
        </section>

        {/* Developer integration */}
        <section className="mx-auto max-w-[1400px] px-6 py-28">
          <Eyebrow>For developers</Eyebrow>
          <h2 className="mb-16 max-w-[16ch] text-4xl font-semibold tracking-[-0.025em] md:text-[3.5rem] md:leading-[1.05]">
            Scan from your pipeline
          </h2>
          <Reveal>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
                <h3 className="mb-3 text-lg font-semibold tracking-[-0.01em]">REST API</h3>
                <p className="mb-4 text-sm text-[var(--text-muted)]">
                  POST a domain, get the full assessment back as JSON. Rate limited, SSRF guarded.
                </p>
                <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs text-slate-300">
{`POST /api/scan
{ "domain": "example.com" }`}
                </pre>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
                <h3 className="mb-3 text-lg font-semibold tracking-[-0.01em]">CLI engine</h3>
                <p className="mb-4 text-sm text-[var(--text-muted)]">
                  The original Python engine for bulk audits on your own machines.
                </p>
                <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs text-slate-300">
{`python3 tls_pq_check.py example.com`}
                </pre>
              </div>
            </div>
            <Link href="/developers" className="mt-6 inline-block text-sm text-[var(--accent)] hover:underline">
              Open the developer portal
            </Link>
          </Reveal>
        </section>

        {/* Final CTA */}
        <section className="border-t border-[var(--border)]">
          <div className="mx-auto max-w-[1400px] px-6 py-28 text-center md:py-36">
            <h2 className="display-huge mx-auto max-w-[14ch]">
              Know before the <span className="accent-text">quantum era</span> does.
            </h2>
            <div className="mt-12">
              <a
                href="/dashboard"
                className="btn-push rounded-full bg-[var(--accent)] px-9 py-4 text-lg font-semibold text-[var(--accent-ink)] transition hover:opacity-85"
              >
                Assess a domain
              </a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
