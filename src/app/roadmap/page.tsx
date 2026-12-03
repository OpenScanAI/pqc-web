import Nav from "@/components/nav";
import Footer from "@/components/footer";

export const metadata = { title: "Migration Roadmap - PQCScanX" };

const PHASES = [
  {
    name: "Discover",
    body: "Build a cryptographic inventory. List every place public-key cryptography is used: TLS endpoints, certificates, VPNs, SSH, code signing, stored secrets.",
    recommendations: [
      "Scan public domains with PQCScanX to capture handshake posture",
      "Inventory certificates and their signature algorithms",
      "Flag data with long confidentiality lifetimes first",
    ],
    links: [
      ["CISA quantum-readiness guidance", "https://www.cisa.gov/resources-tools/resources/quantum-readiness"],
    ],
  },
  {
    name: "Assess",
    body: "For each finding, judge exposure: how long must this data stay secret, and how hard is the component to change? Retired protocol versions are independent of quantum risk but should be fixed in the same pass.",
    recommendations: [
      "Drop TLS 1.0 and 1.1 everywhere they are still accepted",
      "Require TLS 1.3 - hybrid groups do not exist below it",
      "Record which endpoints already negotiate hybrid key exchange",
    ],
    links: [
      ["NIST FIPS 203 (ML-KEM)", "https://csrc.nist.gov/pubs/fips/203/final"],
    ],
  },
  {
    name: "Prioritize",
    body: "Rank by confidentiality lifetime and change effort. Public HTTPS behind a CDN is usually the easiest win; internal PKI and stored data are harder and slower.",
    recommendations: [
      "Long-lived secrets and recorded-traffic exposure first",
      "Quick wins at the CDN edge before deep origin changes",
      "Certificates wait: public CAs have no ML-DSA yet",
    ],
    links: [
      ["IETF TLS working group documents", "https://datatracker.ietf.org/wg/tls/documents/"],
    ],
  },
  {
    name: "Migrate",
    body: "Enable hybrid key exchange X25519MLKEM768 while keeping classical X25519 as a fallback. At a CDN this is often a switch; on your own stack it means upgrading to a PQC-capable TLS library.",
    recommendations: [
      "Enable X25519MLKEM768 at the host or CDN",
      "Upgrade to OpenSSL 3.5+ or an equivalent PQC-capable library",
      "Do not disable classical X25519 - older clients depend on it",
    ],
    links: [
      ["OpenSSL 3.5 release notes", "https://openssl-library.org/post/2025-04-08-openssl-35-release/"],
    ],
  },
  {
    name: "Verify",
    body: "Re-scan after each change and keep scanning on a schedule. A one-time fix regresses quietly when configs drift.",
    recommendations: [
      "Confirm the default handshake negotiates the hybrid group",
      "Confirm legacy protocols stay rejected",
      "Track grade changes over time in scan history",
    ],
    links: [],
  },
];

export default function RoadmapPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[900px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          Migration roadmap
        </p>
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          Discover to verify, in order
        </h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          A practical sequence for moving public HTTPS and beyond toward post-quantum readiness without breaking clients on the way.
        </p>

        <ol className="space-y-10">
          {PHASES.map((phase, i) => (
            <li key={phase.name} className="border-l-2 border-[var(--accent)] pl-8">
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-sm text-[var(--text-muted)]">0{i + 1}</span>
                <h2 className="text-2xl font-semibold tracking-[-0.01em]">{phase.name}</h2>
              </div>
              <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-[var(--text-muted)]">
                {phase.body}
              </p>
              <h3 className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Recommendations
              </h3>
              <ul className="mt-2 list-disc pl-4 text-sm leading-relaxed">
                {phase.recommendations.map((rec, j) => (
                  <li key={j} className="mb-1.5">{rec}</li>
                ))}
              </ul>
              {phase.links.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-4">
                  {phase.links.map(([label, url]) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[var(--accent)] hover:underline"
                    >
                      {label}
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      </main>
      <Footer />
    </div>
  );
}
