import Nav from "@/components/nav";
import Footer from "@/components/footer";

export const metadata = { title: "Resources - PQCScanX" };

const RESOURCES = [
  {
    group: "Standards",
    items: [
      ["NIST FIPS 203 - ML-KEM", "https://csrc.nist.gov/pubs/fips/203/final", "The key encapsulation standard behind hybrid TLS."],
      ["NIST FIPS 204 - ML-DSA", "https://csrc.nist.gov/pubs/fips/204/final", "The lattice signature standard for future certificates."],
      ["NIST FIPS 205 - SLH-DSA", "https://csrc.nist.gov/pubs/fips/205/final", "The hash-based backup signature standard."],
      ["IETF TLS working group", "https://datatracker.ietf.org/wg/tls/documents/", "Hybrid key exchange drafts and TLS 1.3 maintenance."],
    ],
  },
  {
    group: "Guidance",
    items: [
      ["CISA quantum-readiness", "https://www.cisa.gov/resources-tools/resources/quantum-readiness", "Planning guidance for inventory and migration."],
      ["CA/Browser Forum", "https://cabforum.org/", "Where certificate standards get decided."],
    ],
  },
  {
    group: "Implementations",
    items: [
      ["OpenSSL 3.5 release", "https://openssl-library.org/post/2025-04-08-openssl-35-release/", "ML-KEM, ML-DSA and SLH-DSA in a mainstream TLS library."],
      ["Cloudflare PQC rollout", "https://blog.cloudflare.com/pq-2024/", "How hybrid key exchange deployed at CDN scale."],
      ["Chromium quantum announcement", "https://security.googleblog.com/2024/05/advancing-our-amazing-quantum-encryption.html", "Chrome enabling hybrid key exchange by default."],
    ],
  },
];

export default function ResourcesPage() {
  return (
    <div className="min-h-[100dvh]">
      <Nav />
      <main className="mx-auto max-w-[900px] px-6 py-16">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          Resources
        </p>
        <h1 className="mb-4 text-4xl font-semibold tracking-[-0.025em] md:text-5xl">
          Primary sources
        </h1>
        <p className="mb-12 max-w-[60ch] text-[var(--text-muted)]">
          Standards bodies, government guidance and implementation notes. Start here rather than with summaries.
        </p>
        <div className="space-y-10">
          {RESOURCES.map((group) => (
            <section key={group.group}>
              <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">
                {group.group}
              </h2>
              <div className="grid grid-cols-1 gap-3">
                {group.items.map(([title, url, desc]) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lift rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 hover:border-[var(--accent)]"
                  >
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">{desc}</p>
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
