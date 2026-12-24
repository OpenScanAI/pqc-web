// Server-specific configuration for the findings assess.ts reports.
// Snippets assume the server is built against OpenSSL 3.5+ (or equivalent)
// for the ML-KEM groups; each says so in its note.
import type { ScanResult } from "./scan";

// Not imported from scan.ts: that module pulls in node:tls and this file is bundled for the browser.
const isPq = (g?: string) => !!g && /MLKEM|KYBER/i.test(g);

export type FindingCode = "PQ_KEX_MISSING" | "PQ_KEX_NOT_DEFAULT" | "LEGACY_TLS10" | "LEGACY_TLS11" | "TLS13_MISSING";
export type Stack = "nginx" | "apache" | "caddy" | "haproxy" | "cloudflare" | "cloudfront" | "generic";

export interface Remediation {
  code: FindingCode;
  stack: Stack;
  title: string;
  snippet: string;
  docsUrl: string;
}

export function detectStack(scan: Pick<ScanResult, "edge" | "server">): Stack {
  const edge = scan.edge.toLowerCase();
  if (edge === "cloudflare") return "cloudflare";
  if (edge === "cloudfront") return "cloudfront";
  const s = (scan.server ?? "").toLowerCase();
  if (s.startsWith("nginx")) return "nginx";
  if (s.startsWith("apache")) return "apache";
  if (s.startsWith("caddy")) return "caddy";
  if (s.includes("haproxy")) return "haproxy";
  return "generic";
}

const GROUPS = "X25519MLKEM768:X25519";
const DOCS = "https://openquantumsafe.org/applications/tls.html";

export const SNIPPETS: Record<FindingCode, Partial<Record<Stack, string>> & { generic: string }> = {
  PQ_KEX_MISSING: {
    nginx: `# needs nginx built with OpenSSL 3.5+\nssl_ecdh_curve ${GROUPS};`,
    apache: `# needs Apache httpd with OpenSSL 3.5+\nSSLOpenSSLConfCmd Groups ${GROUPS}`,
    caddy: `# Caddy 2.10+\ntls {\n  curves x25519mlkem768 x25519\n}`,
    haproxy: `# HAProxy with OpenSSL 3.5+\nssl-default-bind-curves ${GROUPS}`,
    cloudflare: "Cloudflare enables hybrid post-quantum key agreement on its edge by default. Check SSL/TLS > Edge Certificates > Minimum TLS Version is 1.2 or higher and that no origin rule disables TLS 1.3.",
    cloudfront: "In the CloudFront distribution, set the viewer security policy to the newest available (TLSv1.2_2021 or later) and confirm TLS 1.3 is enabled. Check the AWS documentation for the current post-quantum support status.",
    generic: `# openssl.cnf (OpenSSL 3.5+)\n[system_default_sect]\nGroups = ${GROUPS}`,
  },
  PQ_KEX_NOT_DEFAULT: {
    nginx: `ssl_ecdh_curve ${GROUPS};  # list the hybrid group first`,
    apache: `SSLOpenSSLConfCmd Groups ${GROUPS}  # hybrid first`,
    caddy: "tls {\n  curves x25519mlkem768 x25519\n}",
    haproxy: `ssl-default-bind-curves ${GROUPS}`,
    generic: `# openssl.cnf\nGroups = ${GROUPS}   # hybrid group first`,
  },
  LEGACY_TLS10: {
    nginx: "ssl_protocols TLSv1.2 TLSv1.3;",
    apache: "SSLProtocol -all +TLSv1.2 +TLSv1.3",
    caddy: "tls {\n  protocols tls1.2 tls1.3\n}",
    haproxy: "ssl-default-bind-options ssl-min-ver TLSv1.2",
    cloudflare: "SSL/TLS > Edge Certificates > Minimum TLS Version: set to 1.2.",
    cloudfront: "Set the viewer security policy to TLSv1.2_2021 or later.",
    generic: "# openssl.cnf\nMinProtocol = TLSv1.2",
  },
  LEGACY_TLS11: {} as never,
  TLS13_MISSING: {
    nginx: "ssl_protocols TLSv1.2 TLSv1.3;  # needs OpenSSL 1.1.1+",
    apache: "SSLProtocol -all +TLSv1.2 +TLSv1.3",
    caddy: "# TLS 1.3 is on by default; remove any 'protocols' line that excludes it",
    haproxy: "ssl-default-bind-options ssl-min-ver TLSv1.2  # TLS 1.3 needs OpenSSL 1.1.1+",
    cloudflare: "SSL/TLS > Edge Certificates > TLS 1.3: On.",
    generic: "# openssl.cnf\nMinProtocol = TLSv1.2\nMaxProtocol = TLSv1.3",
  },
};
SNIPPETS.LEGACY_TLS11 = SNIPPETS.LEGACY_TLS10;

const TITLES: Record<FindingCode, string> = {
  PQ_KEX_MISSING: "Turn on hybrid post-quantum key exchange",
  PQ_KEX_NOT_DEFAULT: "Prefer the hybrid post-quantum group",
  LEGACY_TLS10: "Turn off TLS 1.0",
  LEGACY_TLS11: "Turn off TLS 1.1",
  TLS13_MISSING: "Enable TLS 1.3",
};

/** Findings present in this scan, as codes. */
export function findingCodes(scan: ScanResult): FindingCode[] {
  const codes: FindingCode[] = [];
  const st = (v: string) => scan.versions[v]?.status;
  if (st("TLS 1.0") === "accepted") codes.push("LEGACY_TLS10");
  if (st("TLS 1.1") === "accepted") codes.push("LEGACY_TLS11");
  if (st("TLS 1.3") === "rejected" || st("TLS 1.3") === "unclear") codes.push("TLS13_MISSING");
  if (!isPq(scan.handshake.group)) codes.push(scan.hybridOnly.ok ? "PQ_KEX_NOT_DEFAULT" : "PQ_KEX_MISSING");
  return codes;
}

export function remediationFor(scan: ScanResult): Remediation[] {
  const stack = detectStack(scan);
  return findingCodes(scan).map((code) => {
    const set = SNIPPETS[code];
    const effective: Stack = set[stack] ? stack : "generic";
    return { code, stack: effective, title: TITLES[code], snippet: set[effective] as string, docsUrl: DOCS };
  });
}
