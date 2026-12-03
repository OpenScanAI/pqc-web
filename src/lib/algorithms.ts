// Technical reference data for the algorithm explorer. All entries are
// original summaries of public standards and widely documented behavior.
export interface AlgorithmInfo {
  slug: string;
  name: string;
  kind: string;
  standard?: string;
  standardUrl?: string;
  tagline: string;
  what: string;
  useCases: string[];
  compatibility: string[];
  notes: string[];
}

export const ALGORITHMS: AlgorithmInfo[] = [
  {
    slug: "ml-kem",
    name: "ML-KEM",
    kind: "Key encapsulation mechanism",
    standard: "FIPS 203",
    standardUrl: "https://csrc.nist.gov/pubs/fips/203/final",
    tagline: "The lattice-based successor to classical key exchange.",
    what:
      "ML-KEM (Module-Lattice-based Key Encapsulation Mechanism) is the NIST-standardized form of CRYSTALS-Kyber. It lets two parties establish a shared secret over an untrusted channel, and its security rests on the hardness of structured lattice problems rather than integer factorization or discrete logarithms.",
    useCases: [
      "TLS hybrid key exchange (paired with X25519 as X25519MLKEM768)",
      "VPN and messaging protocols migrating away from ECDH",
      "Any channel where recorded traffic must stay confidential long-term",
    ],
    compatibility: [
      "Implemented in OpenSSL 3.5, BoringSSL and other modern TLS libraries",
      "ML-KEM-768 is the parameter set used in the widely deployed hybrid TLS group",
      "Not directly usable in older TLS stacks without library upgrades",
    ],
    notes: [
      "Ciphertexts and public keys are larger than classical ECDH values, which affects handshake size",
      "Standardized by NIST in August 2024 after a multi-year public evaluation",
    ],
  },
  {
    slug: "ml-dsa",
    name: "ML-DSA",
    kind: "Digital signature",
    standard: "FIPS 204",
    standardUrl: "https://csrc.nist.gov/pubs/fips/204/final",
    tagline: "The lattice-based successor to RSA and ECDSA signatures.",
    what:
      "ML-DSA (Module-Lattice-based Digital Signature Algorithm) is the NIST-standardized form of CRYSTALS-Dilithium. It provides authentication and integrity for messages and is the primary candidate for post-quantum certificates, code signing and protocol authentication.",
    useCases: [
      "Future TLS certificate signatures (once public CAs adopt it)",
      "Code signing and firmware signing",
      "Protocol authentication where quantum resistance is required",
    ],
    compatibility: [
      "Supported in OpenSSL 3.5 and other PQC-capable libraries",
      "Public CAs do not yet issue ML-DSA certificates at scale - keep existing certificates for now",
      "Signature and key sizes are larger than ECDSA, affecting certificate chain size",
    ],
    notes: [
      "Standardized by NIST in August 2024",
      "SLH-DSA (FIPS 205) is the hash-based backup with different security assumptions",
    ],
  },
  {
    slug: "slh-dsa",
    name: "SLH-DSA",
    kind: "Digital signature (hash-based)",
    standard: "FIPS 205",
    standardUrl: "https://csrc.nist.gov/pubs/fips/205/final",
    tagline: "A stateless hash-based fallback if lattice assumptions ever fail.",
    what:
      "SLH-DSA (Stateless Hash-based Digital Signature Algorithm) is the NIST-standardized form of SPHINCS+. Its security relies only on the properties of cryptographic hash functions, making it a conservative backup to ML-DSA. Signatures are significantly larger and slower to produce than lattice-based alternatives.",
    useCases: [
      "Long-lived signatures where conservative assumptions matter most",
      "Firmware and code signing that must remain valid for decades",
      "Backup option if lattice-based schemes are ever weakened",
    ],
    compatibility: [
      "Supported in OpenSSL 3.5 and other PQC-capable libraries",
      "Larger signatures make it impractical for TLS certificate chains today",
      "Best suited to offline signing scenarios rather than live handshakes",
    ],
    notes: [
      "Standardized by NIST in August 2024",
      "Stateless design avoids the key-reuse hazards of earlier stateful hash-based schemes",
    ],
  },
  {
    slug: "x25519",
    name: "X25519",
    kind: "Classical key exchange (elliptic curve)",
    tagline: "The classical workhorse of TLS 1.3 - fast, but quantum-vulnerable.",
    what:
      "X25519 is elliptic-curve Diffie-Hellman over Curve25519. It is the dominant classical key exchange in TLS 1.3 thanks to its speed and solid engineering. Its security relies on the elliptic-curve discrete logarithm problem, which a sufficiently large quantum computer running Shor's algorithm would break.",
    useCases: [
      "Default classical key exchange in TLS 1.3",
      "Fallback for clients that cannot negotiate hybrid groups",
      "Any existing deployment not yet migrated to hybrid exchange",
    ],
    compatibility: [
      "Universally supported in modern TLS stacks",
      "Must remain enabled as a fallback while hybrid support rolls out",
      "Removing it breaks older clients; removing it is not part of current migration guidance",
    ],
    notes: [
      "Quantum-vulnerable in principle, but there is no cryptographically relevant quantum computer today",
      "Hybrid groups pair X25519 with ML-KEM so the connection is secure if either part holds",
    ],
  },
  {
    slug: "x25519mlkem768",
    name: "X25519MLKEM768",
    kind: "Hybrid key exchange group",
    standard: "IETF TLS WG draft",
    standardUrl: "https://datatracker.ietf.org/wg/tls/documents/",
    tagline: "Classical speed plus lattice security, negotiated as one group.",
    what:
      "X25519MLKEM768 combines the classical X25519 exchange with ML-KEM-768 encapsulation. The resulting shared secret is secure as long as at least one of the two components holds. It is the hybrid group deployed by Chrome, Cloudflare and other major TLS endpoints, and the group this scanner probes for.",
    useCases: [
      "Default hybrid group for TLS 1.3 at browsers and CDNs",
      "First concrete step in any PQC migration for public HTTPS",
      "Protection against harvest now, decrypt later attacks on live traffic",
    ],
    compatibility: [
      "Supported by Chrome by default and by Cloudflare's edge",
      "Available in OpenSSL 3.5 and BoringSSL-based stacks",
      "Older clients ignore it and fall back to classical X25519, which must stay enabled",
    ],
    notes: [
      "Larger handshake messages than classical TLS, which can stress broken middleboxes",
      "Hybrid key exchange covers live traffic only - certificates and stored data need separate work",
    ],
  },
  {
    slug: "hybrid-key-exchange",
    name: "Hybrid key exchange",
    kind: "Design pattern",
    tagline: "Run classical and post-quantum exchange together, fail neither.",
    what:
      "Hybrid key exchange runs two key establishment algorithms in parallel and combines the results, so the connection stays secure if either algorithm survives. It is the deployment pattern that lets the internet adopt post-quantum cryptography without dropping support for existing clients.",
    useCases: [
      "Transition strategy for TLS, VPN and messaging protocols",
      "Protecting traffic with long confidentiality lifetimes",
      "Gradual migration while clients upgrade at their own pace",
    ],
    compatibility: [
      "X25519MLKEM768 is the dominant deployed hybrid group in TLS 1.3",
      "Servers that support both accept whichever the client offers",
      "Classical fallback must remain until hybrid support is universal",
    ],
    notes: [
      "Hybrid covers the live handshake only; signatures and stored data are separate problems",
      "The scanner proves hybrid support by forcing a hybrid-only client probe",
    ],
  },
  {
    slug: "classical-cryptography",
    name: "Classical cryptography",
    kind: "Baseline",
    tagline: "RSA, ECDSA and ECDH - secure today, quantum-vulnerable tomorrow.",
    what:
      "Classical public-key cryptography (RSA, ECDSA, ECDH) underpins nearly all current TLS. Its mathematical foundations (integer factorization, discrete logarithms) are breakable by a sufficiently large quantum computer running Shor's algorithm. Symmetric algorithms like AES are affected far less and mainly need longer keys.",
    useCases: [
      "Current TLS certificates (RSA, ECDSA)",
      "Current TLS key exchange (X25519, P-256)",
      "Legacy protocol versions that must be retired independently of quantum work",
    ],
    compatibility: [
      "Universally deployed and required as fallback during migration",
      "TLS 1.0 and 1.1 are deprecated regardless of quantum concerns",
      "Classical certificate signatures remain the only option from public CAs for now",
    ],
    notes: [
      "Harvest now, decrypt later makes classical-only traffic a risk for long-lived secrets",
      "Migration guidance: hybrid key exchange first, certificates when ML-DSA arrives",
    ],
  },
];

export function getAlgorithm(slug: string): AlgorithmInfo | undefined {
  return ALGORITHMS.find((a) => a.slug === slug);
}
