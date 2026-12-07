import Nav from "@/components/nav";
import Footer from "@/components/footer";

export const metadata = { title: "About - PQCScanX" };

export default function AboutPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[860px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          About
        </p>
        <h1 className="mb-8 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          What PQCScanX is, and is not
        </h1>
        <div className="space-y-6 text-sm leading-relaxed text-[var(--text-muted)]">
          <p>
            PQCScanX is a post-quantum readiness assessment platform. It probes the public HTTPS handshake of a domain and reports what protocols, ciphers, key exchange groups and certificate signatures it finds, then turns those findings into a grade and a fix list.
          </p>
          <p>
            The scan engine is the open-source tls-pq-check approach, ported to TypeScript on Node&apos;s TLS stack. The grading rules are transparent and documented in the developer portal.
          </p>
          <h2 className="pt-4 text-xl font-semibold tracking-[-0.01em] text-[var(--text)]">Scope</h2>
          <p>
            A scan covers the public HTTPS handshake only. It does not check SSH, VPNs, origin servers behind a CDN, internal PKI, or stored data. A grade A result means the public handshake is in good shape - it does not mean the domain is completely quantum-safe. Certificate signatures, internal services and data at rest need separate work.
          </p>
          <h2 className="pt-4 text-xl font-semibold tracking-[-0.01em] text-[var(--text)]">Safety</h2>
          <p>
            Only public domains are accepted. Private and reserved IP ranges are refused before any connection is attempted. Scans are rate limited per client. No credentials, cookies or payloads are involved - the scanner only opens TLS connections and reads what the server offers.
          </p>
          <h2 className="pt-4 text-xl font-semibold tracking-[-0.01em] text-[var(--text)]">Source</h2>
          <p>
            The full codebase is public at{" "}
            <a href="https://github.com/OpenScanAI/pqc-web" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline">
              github.com/OpenScanAI/pqc-web
            </a>
            . Issues and contributions are welcome.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
