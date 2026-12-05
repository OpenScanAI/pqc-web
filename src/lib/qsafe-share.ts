import type { QsafeChain } from "./qsafe";

export function buildChainXShareUrl(chain: QsafeChain, siteUrl: string): string {
  const tierLabel = chain.tier.replace(/-/g, " ");
  const text =
    `${chain.name} (${chain.symbol}) ranks #${chain.rank} on the PQ Chain Scorecard with PQ Score ${chain.pqScore}.\n\n` +
    `Status: ${tierLabel} · Quantum risk: ${chain.quantumRisk}\n\n` +
    `Post-quantum blockchain screener.`;

  const params = new URLSearchParams();
  params.set("text", text);
  if (siteUrl) params.set("url", siteUrl);

  return `https://x.com/intent/tweet?${params.toString()}`;
}

export type GlobalShareMessageId = "top3" | "hot-take" | "thread-starter";

export const GLOBAL_SHARE_MESSAGES: { id: GlobalShareMessageId; label: string }[] = [
  { id: "top3", label: "Top 3 snapshot" },
  { id: "hot-take", label: "Hot take" },
  { id: "thread-starter", label: "Thread starter" },
];

function topChains(chains: QsafeChain[], n = 3): QsafeChain[] {
  return [...chains].sort((a, b) => a.rank - b.rank).slice(0, n);
}

export function buildGlobalXShareUrl(
  messageId: GlobalShareMessageId,
  chains: QsafeChain[],
  siteUrl: string
): string {
  const top = topChains(chains, 3);
  const names = top.map((c) => c.name).join(" · ");
  const lines = top.map((c, i) => `${i + 1}. ${c.name} (${c.symbol}) — PQ Score ${c.pqScore}`).join("\n");

  let text = "";
  switch (messageId) {
    case "top3":
      text = `Top quantum-secure chains on the PQ Chain Scorecard right now:\n\n${lines}\n\n${siteUrl}`;
      break;
    case "hot-take":
      text =
        `Most people track price. Almost nobody tracks quantum risk.\n\n` +
        `The PQ Chain Scorecard ranks blockchains by post-quantum cryptography readiness.\n\n` +
        `Top 3: ${names}\n\n${siteUrl}`;
      break;
    case "thread-starter":
      text =
        `A quantum computer large enough to break ECDSA/RSA would rewrite crypto markets overnight.\n\n` +
        `The PQ Chain Scorecard tracks which chains are actually ready:\n\n${lines}\n\n${siteUrl}`;
      break;
  }

  const params = new URLSearchParams();
  params.set("text", text);
  if (siteUrl) params.set("url", siteUrl);

  return `https://x.com/intent/tweet?${params.toString()}`;
}
