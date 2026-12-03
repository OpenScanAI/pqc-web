// Curated PQC intelligence entries. Each entry links to its original
// source. Summaries are editorial analyst notes, not fetched source text.
export type IntelCategory =
  | "PQC Standards"
  | "Security Advisories"
  | "TLS Updates"
  | "Cryptographic Libraries"
  | "Algorithm Updates"
  | "Migration Announcements";

export interface IntelEntry {
  id: string;
  title: string;
  date: string;
  category: IntelCategory;
  source: string;
  sourceUrl: string;
  affected: string[];
  importance: "Critical" | "High" | "Medium";
  summary: string;
}

export const INTEL_ENTRIES: IntelEntry[] = [
  {
    id: "fips203-205-final",
    title: "NIST finalizes FIPS 203, 204 and 205 - the first PQC standards",
    date: "2024-08-13",
    category: "PQC Standards",
    source: "NIST",
    sourceUrl: "https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards",
    affected: ["ML-KEM", "ML-DSA", "SLH-DSA"],
    importance: "Critical",
    summary:
      "NIST published the final versions of its first three post-quantum standards: ML-KEM for key establishment, and ML-DSA plus SLH-DSA for digital signatures. This is the reference point every migration plan is anchored to.",
  },
  {
    id: "openssl-35-mlkem",
    title: "OpenSSL 3.5 adds ML-KEM, ML-DSA and SLH-DSA support",
    date: "2025-04-08",
    category: "Cryptographic Libraries",
    source: "OpenSSL",
    sourceUrl: "https://openssl-library.org/post/2025-04-08-openssl-35-release/",
    affected: ["OpenSSL", "ML-KEM", "TLS"],
    importance: "High",
    summary:
      "OpenSSL 3.5 shipped server and client support for the hybrid groups X25519MLKEM768 and X25519MLKEM1024, making hybrid TLS handshakes available to any stack built on OpenSSL.",
  },
  {
    id: "chrome-hybrid-default",
    title: "Chrome enables X25519MLKEM768 by default in TLS",
    date: "2024-05-01",
    category: "TLS Updates",
    source: "Chromium Blog",
    sourceUrl: "https://security.googleblog.com/2024/05/advancing-our-amazing-quantum-encryption.html",
    affected: ["Chrome", "TLS 1.3", "X25519MLKEM768"],
    importance: "High",
    summary:
      "Chrome began offering the hybrid key exchange group X25519MLKEM768 by default. Servers that support it negotiate it automatically with current Chrome versions - no client-side work needed.",
  },
  {
    id: "cloudflare-pq-rollout",
    title: "Cloudflare completes post-quantum key agreement rollout for TLS connections",
    date: "2024-09-26",
    category: "Migration Announcements",
    source: "Cloudflare Blog",
    sourceUrl: "https://blog.cloudflare.com/pq-2024/",
    affected: ["Cloudflare", "X25519MLKEM768", "TLS"],
    importance: "High",
    summary:
      "Cloudflare enabled hybrid post-quantum key agreement for most TLS connections terminating at its edge. Sites behind Cloudflare typically inherit hybrid support without changing origin configuration.",
  },
  {
    id: "cisa-quantum-readiness",
    title: "CISA publishes quantum-readiness planning guidance",
    date: "2023-08-21",
    category: "Security Advisories",
    source: "CISA",
    sourceUrl: "https://www.cisa.gov/resources-tools/resources/quantum-readiness",
    affected: ["Government", "Enterprise", "Migration planning"],
    importance: "Medium",
    summary:
      "CISA urges organizations to build a cryptographic inventory and a migration roadmap now, before cryptographically relevant quantum computers exist. Inventory first, then prioritize, then migrate.",
  },
  {
    id: "ietf-tls-mlkem-draft",
    title: "IETF work on hybrid key exchange in TLS 1.3 progresses",
    date: "2024-10-01",
    category: "PQC Standards",
    source: "IETF Datatracker",
    sourceUrl: "https://datatracker.ietf.org/wg/tls/documents/",
    affected: ["TLS 1.3", "Hybrid key exchange", "X25519MLKEM768"],
    importance: "Medium",
    summary:
      "The TLS working group continues standardizing hybrid key exchange groups including X25519MLKEM768. Deployed implementations already interoperate with the draft labels used by browsers and CDNs.",
  },
  {
    id: "openssl-35-cves-pq",
    title: "OpenSSL security advisories continue through PQC transition",
    date: "2025-05-30",
    category: "Security Advisories",
    source: "OpenSSL News",
    sourceUrl: "https://openssl-library.org/news/vulnerabilities/",
    affected: ["OpenSSL", "TLS"],
    importance: "Medium",
    summary:
      "Routine OpenSSL advisories keep landing while PQC support rolls out. Patching cadence matters: a hybrid handshake does not compensate for an unpatched TLS library.",
  },
  {
    id: "firefox-pq-follow",
    title: "Firefox tracks hybrid PQC key exchange support",
    date: "2024-11-01",
    category: "TLS Updates",
    source: "Mozilla Bug Tracker",
    sourceUrl: "https://bugzilla.mozilla.org/",
    affected: ["Firefox", "NSS", "X25519MLKEM768"],
    importance: "Medium",
    summary:
      "Mozilla's NSS library work on hybrid groups continues. Clients that lack hybrid support still connect fine through classical X25519 - which is why the fallback must stay enabled.",
  },
  {
    id: "hndl-advisory",
    title: "Harvest now, decrypt later attacks drive TLS PQC urgency",
    date: "2024-01-01",
    category: "Security Advisories",
    source: "CISA",
    sourceUrl: "https://www.cisa.gov/resources-tools/resources/quantum-readiness",
    affected: ["TLS", "Data confidentiality", "Long-lived secrets"],
    importance: "Critical",
    summary:
      "Adversaries can record encrypted traffic today and decrypt it once quantum computers mature. Data with a long confidentiality lifetime needs hybrid key exchange first.",
  },
  {
    id: "mldsa-ca-readiness",
    title: "Public CAs have not yet issued ML-DSA certificates at scale",
    date: "2025-06-01",
    category: "Algorithm Updates",
    source: "CA/Browser Forum",
    sourceUrl: "https://cabforum.org/",
    affected: ["ML-DSA", "Certificates", "PKI"],
    importance: "Medium",
    summary:
      "Certificate signatures remain classical (RSA, ECDSA) across public PKI. Replacing working certificates early is not recommended - track CA/Browser Forum work instead.",
  },
];

export const INTEL_CATEGORIES: IntelCategory[] = [
  "PQC Standards",
  "Security Advisories",
  "TLS Updates",
  "Cryptographic Libraries",
  "Algorithm Updates",
  "Migration Announcements",
];
