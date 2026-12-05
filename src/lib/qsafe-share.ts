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
