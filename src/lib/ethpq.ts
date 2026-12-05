export interface EthpqTrack {
  slug: string;
  name: string;
  description: string;
  status: "active" | "completed" | "experimental";
  proofCount: number;
  contributorCount: number;
  repo: string; // e.g. "ethereum/execution-specs"
}

export interface EthpqContributor {
  username: string;
  name: string;
  avatar: string;
  contributions: number;
  score: number;
  tracks: string[];
}

export interface EthpqProof {
  id: string;
  trackSlug: string;
  title: string;
  description: string;
  author: string;
  date: string;
  status: "verified" | "pending" | "experimental";
  prNumber: number;
  repo: string;
  hash?: string;
}

export interface EthpqActivity {
  id: string;
  type: "pr" | "proof" | "commit" | "review";
  title: string;
  author: string;
  time: string;
  trackSlug: string;
  prNumber?: number;
  repo?: string;
}

export interface EthpqData {
  fetchedAt: string;
  tracks: EthpqTrack[];
  contributors: EthpqContributor[];
  proofs: EthpqProof[];
  activity: EthpqActivity[];
}

const ETHPQ_SNAPSHOT: EthpqData = {
  fetchedAt: "2026-12-05T00:00:00Z",
  tracks: [
    {
      slug: "state-pruning",
      name: "State Pruning & Hash Trees",
      description: "Optimizing Merkle Patricia and Verkle tree structures for quantum-resistant accumulator proofs.",
      status: "active",
      proofCount: 14,
      contributorCount: 22,
      repo: "ethereum/execution-specs",
    },
    {
      slug: "falcon-signatures",
      name: "Falcon / SPHINCS+ Signatures",
      description: "Integrating lattice and hash-based stateful signatures into execution clients and devnets.",
      status: "active",
      proofCount: 19,
      contributorCount: 31,
      repo: "ethereum/go-ethereum",
    },
    {
      slug: "devnet-1",
      name: "pq-devnet-1 Tooling",
      description: "Multi-client testnet infrastructure supporting hybrid signature transactions and blob validation.",
      status: "completed",
      proofCount: 27,
      contributorCount: 45,
      repo: "ethereum/pq-devnet-1",
    },
    {
      slug: "account-abstraction",
      name: "ERC-4337 PQ Validators",
      description: "Account abstraction modules supporting post-quantum fallback signers and social recovery.",
      status: "experimental",
      proofCount: 9,
      contributorCount: 16,
      repo: "eth-infinitism/account-abstraction",
    },
  ],
  contributors: [
    {
      username: "qc-researcher",
      name: "Dr. Elena Rostova",
      avatar: "https://github.com/qc-researcher.png",
      contributions: 34,
      score: 1420,
      tracks: ["state-pruning", "falcon-signatures"],
    },
    {
      username: "lattice-master",
      name: "Marcus Vance",
      avatar: "https://github.com/lattice-master.png",
      contributions: 28,
      score: 1190,
      tracks: ["falcon-signatures", "devnet-1"],
    },
    {
      username: "hash-tree-fan",
      name: "Sarah Chen",
      avatar: "https://github.com/hash-tree-fan.png",
      contributions: 21,
      score: 980,
      tracks: ["state-pruning", "account-abstraction"],
    },
    {
      username: "devnet-builder",
      name: "Alexandre Dubois",
      avatar: "https://github.com/devnet-builder.png",
      contributions: 19,
      score: 870,
      tracks: ["devnet-1"],
    },
  ],
  proofs: [
    {
      id: "proof-01",
      trackSlug: "falcon-signatures",
      title: "Falcon-512 Fast Verification Precompile",
      description: "Optimized assembly implementation of Falcon-512 signature verification for EVM precompiles.",
      author: "lattice-master",
      date: "2026-12-04",
      status: "verified",
      prNumber: 314,
      repo: "ethereum/go-ethereum",
      hash: "0x8f4c2e...91ab",
    },
    {
      id: "proof-02",
      trackSlug: "state-pruning",
      title: "Verkle Tree Witness Compression for PQ",
      description: "Reduces witness size by 42% when combining Verkle commitment proofs with post-quantum hashes.",
      author: "qc-researcher",
      date: "2026-12-03",
      status: "verified",
      prNumber: 892,
      repo: "ethereum/execution-specs",
      hash: "0x3b1a9f...77cd",
    },
    {
      id: "proof-03",
      trackSlug: "devnet-1",
      title: "pq-devnet-1 Multi-Client P2P Handshake Patch",
      description: "Enables hybrid Secp256k1 + SPHINCS+ peer authentication on devnet-1 node discovery.",
      author: "devnet-builder",
      date: "2026-12-02",
      status: "verified",
      prNumber: 45,
      repo: "ethereum/pq-devnet-1",
      hash: "0x7e2f1d...44ef",
    },
    {
      id: "proof-04",
      trackSlug: "account-abstraction",
      title: "ERC-4337 Falcon Paymaster Validation Module",
      description: "Smart account paymaster validation supporting lattice-based challenge-response.",
      author: "hash-tree-fan",
      date: "2026-12-01",
      status: "pending",
      prNumber: 112,
      repo: "eth-infinitism/account-abstraction",
      hash: "0x9d0c8b...33aa",
    },
  ],
  activity: [
    {
      id: "act-01",
      type: "pr",
      title: "Falcon-512 Fast Verification Precompile",
      author: "lattice-master",
      time: "2 hours ago",
      trackSlug: "falcon-signatures",
      prNumber: 314,
      repo: "ethereum/go-ethereum",
    },
    {
      id: "act-02",
      type: "proof",
      title: "Verkle Tree Witness Compression for PQ",
      author: "qc-researcher",
      time: "Yesterday",
      trackSlug: "state-pruning",
      prNumber: 892,
      repo: "ethereum/execution-specs",
    },
    {
      id: "act-03",
      type: "review",
      title: "Security audit notes on SPHINCS+ stateful nonce handling",
      author: "Dr. Elena Rostova",
      time: "3 days ago",
      trackSlug: "falcon-signatures",
      prNumber: 301,
      repo: "ethereum/go-ethereum",
    },
  ],
};

export function getEthpqData(): EthpqData {
  return ETHPQ_SNAPSHOT;
}

export function getGithubPrUrl(repo: string, prNumber: number): string {
  return `https://github.com/${repo}/pull/${prNumber}`;
}
