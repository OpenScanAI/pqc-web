// Server-specific remediation snippets for each finding code.
// When the detected edge/server is known we show a tailored snippet; otherwise
// a generic OpenSSL/web-server snippet is returned.

export interface Remediation {
  code: string;
  title: string;
  snippet: string;
  docsUrl?: string;
}

type SnippetMap = Record<string, { title: string; snippet: string; docsUrl?: string }>;

const GENERIC: SnippetMap = {
  LEGACY_TLS10: {
    title: "Disable TLS 1.0",
    snippet: "Configure the server to reject TLS 1.0. Keep TLS 1.2 and TLS 1.3 enabled.",
    docsUrl: "https://datatracker.ietf.org/doc/rfc8996/",
  },
  LEGACY_TLS11: {
    title: "Disable TLS 1.1",
    snippet: "Configure the server to reject TLS 1.1. Keep TLS 1.2 and TLS 1.3 enabled.",
    docsUrl: "https://datatracker.ietf.org/doc/rfc8996/",
  },
  TLS13_MISSING: {
    title: "Enable TLS 1.3",
    snippet: "Enable TLS 1.3 in the server configuration and prefer it over TLS 1.2.",
    docsUrl: "https://datatracker.ietf.org/doc/rfc8446/",
  },
  HYBRID_DEFAULT_MISSING: {
    title: "Prefer a hybrid PQ key exchange group",
    snippet: "Set the server to prefer X25519MLKEM768 (or another hybrid PQ group) in TLS 1.3. Requires OpenSSL 3.5+ or equivalent.",
    docsUrl: "https://www.openssl.org/docs/manmaster/man1/openssl-ciphers.html",
  },
  HYBRID_NOT_DEFAULT: {
    title: "Prefer the hybrid PQ group by default",
    snippet: "Reorder groups so the hybrid PQ group is listed first. Clients and servers negotiate the first mutually supported group in TLS 1.3.",
    docsUrl: "https://www.openssl.org/docs/manmaster/man1/openssl-ciphers.html",
  },
  NO_HYBRID_KEX: {
    title: "Enable hybrid PQ key exchange",
    snippet: "Add support for X25519MLKEM768 in TLS 1.3. Requires OpenSSL 3.5+ or a TLS library that supports ML-KEM hybrids.",
    docsUrl: "https://www.openssl.org/docs/manmaster/man1/openssl-ciphers.html",
  },
  CERT_CLASSICAL: {
    title: "Watch for post-quantum certificates",
    snippet: "Public CAs do not yet issue ML-DSA certificates at scale. Monitor CA/Browser Forum and your CA's roadmap; do not replace a valid classical certificate early.",
    docsUrl: "https://csrc.nist.gov/projects/post-quantum-cryptography",
  },
};

const EDGE_SNIPPETS: Record<string, SnippetMap> = {
  Cloudflare: {
    HYBRID_DEFAULT_MISSING: {
      title: "Cloudflare: prefer hybrid PQ key exchange",
      snippet: "In the Cloudflare dashboard go to SSL/TLS > Edge Certificates and enable 'Post Quantum Key Agreement'. TLS 1.3 must be enabled.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/post-quantum-cryptography/",
    },
    HYBRID_NOT_DEFAULT: {
      title: "Cloudflare: prefer hybrid PQ key exchange",
      snippet: "In the Cloudflare dashboard go to SSL/TLS > Edge Certificates and enable 'Post Quantum Key Agreement'. This makes X25519MLKEM768 the default.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/post-quantum-cryptography/",
    },
    NO_HYBRID_KEX: {
      title: "Cloudflare: enable hybrid PQ key exchange",
      snippet: "In the Cloudflare dashboard go to SSL/TLS > Edge Certificates and enable 'Post Quantum Key Agreement'.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/post-quantum-cryptography/",
    },
    LEGACY_TLS10: {
      title: "Cloudflare: disable TLS 1.0",
      snippet: "In the Cloudflare dashboard go to SSL/TLS > Edge Certificates > Minimum TLS Version and set it to TLS 1.2 or higher.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls-version/",
    },
    LEGACY_TLS11: {
      title: "Cloudflare: disable TLS 1.1",
      snippet: "In the Cloudflare dashboard go to SSL/TLS > Edge Certificates > Minimum TLS Version and set it to TLS 1.2 or higher.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls-version/",
    },
    TLS13_MISSING: {
      title: "Cloudflare: enable TLS 1.3",
      snippet: "TLS 1.3 is enabled by default on Cloudflare. If disabled, go to SSL/TLS > Edge Certificates and turn TLS 1.3 back on.",
      docsUrl: "https://developers.cloudflare.com/ssl/edge-certificates/additional-options/tls-1-3/",
    },
  },
  "AWS CloudFront": {
    HYBRID_DEFAULT_MISSING: {
      title: "CloudFront: use a TLS 1.3 security policy",
      snippet: "Create or edit a CloudFront distribution, go to Behaviors > Edit > Viewer Protocol Policy, and choose a security policy that supports TLS 1.3 and PQ groups.",
      docsUrl: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/secure-connections-supported-viewer-protocols-ciphers.html",
    },
    NO_HYBRID_KEX: {
      title: "CloudFront: use a TLS 1.3 security policy",
      snippet: "Choose a TLS 1.3 security policy on the CloudFront distribution. CloudFront's TLS 1.3 policies include hybrid PQ groups.",
      docsUrl: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/secure-connections-supported-viewer-protocols-ciphers.html",
    },
    LEGACY_TLS10: {
      title: "CloudFront: set minimum TLS version",
      snippet: "In the CloudFront distribution security policy, set the minimum protocol version to TLS 1.2_2019 or later.",
      docsUrl: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/secure-connections-supported-viewer-protocols-ciphers.html",
    },
    LEGACY_TLS11: {
      title: "CloudFront: set minimum TLS version",
      snippet: "In the CloudFront distribution security policy, set the minimum protocol version to TLS 1.2_2019 or later.",
      docsUrl: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/secure-connections-supported-viewer-protocols-ciphers.html",
    },
    TLS13_MISSING: {
      title: "CloudFront: enable TLS 1.3",
      snippet: "Select a security policy that includes TLS 1.3, such as TLSv1.2_2021 or TLSv1.3_2022.",
      docsUrl: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/secure-connections-supported-viewer-protocols-ciphers.html",
    },
  },
  Akamai: {
    HYBRID_DEFAULT_MISSING: {
      title: "Akamai: configure TLS 1.3 cipher suite",
      snippet: "In Akamai Control Center, go to Configure > Security > TLS Settings and select a TLS 1.3 cipher suite that includes hybrid PQ groups.",
      docsUrl: "https://techdocs.akamai.com/property-mgr/docs/tls-settings",
    },
    NO_HYBRID_KEX: {
      title: "Akamai: enable hybrid PQ key exchange",
      snippet: "Enable TLS 1.3 and select a cipher suite that includes hybrid PQ key exchange groups in Akamai Control Center.",
      docsUrl: "https://techdocs.akamai.com/property-mgr/docs/tls-settings",
    },
    LEGACY_TLS10: {
      title: "Akamai: set minimum TLS version",
      snippet: "In Akamai Control Center, set the minimum TLS version to 1.2 under Configure > Security > TLS Settings.",
      docsUrl: "https://techdocs.akamai.com/property-mgr/docs/tls-settings",
    },
    LEGACY_TLS11: {
      title: "Akamai: set minimum TLS version",
      snippet: "In Akamai Control Center, set the minimum TLS version to 1.2 under Configure > Security > TLS Settings.",
      docsUrl: "https://techdocs.akamai.com/property-mgr/docs/tls-settings",
    },
    TLS13_MISSING: {
      title: "Akamai: enable TLS 1.3",
      snippet: "Enable TLS 1.3 in Akamai Control Center under Configure > Security > TLS Settings.",
      docsUrl: "https://techdocs.akamai.com/property-mgr/docs/tls-settings",
    },
  },
};

const SERVER_SNIPPETS: Record<string, SnippetMap> = {
  nginx: {
    HYBRID_DEFAULT_MISSING: {
      title: "nginx: prefer X25519MLKEM768",
      snippet: "ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;\nssl_protocols TLSv1.2 TLSv1.3;",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_ecdh_curve",
    },
    HYBRID_NOT_DEFAULT: {
      title: "nginx: prefer X25519MLKEM768",
      snippet: "ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;\n# List the hybrid group first so it is negotiated by default.",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_ecdh_curve",
    },
    NO_HYBRID_KEX: {
      title: "nginx: enable X25519MLKEM768",
      snippet: "ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;\n# Requires nginx built against OpenSSL 3.5+ or BoringSSL with ML-KEM support.",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_ecdh_curve",
    },
    LEGACY_TLS10: {
      title: "nginx: disable TLS 1.0",
      snippet: "ssl_protocols TLSv1.2 TLSv1.3;",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_protocols",
    },
    LEGACY_TLS11: {
      title: "nginx: disable TLS 1.1",
      snippet: "ssl_protocols TLSv1.2 TLSv1.3;",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_protocols",
    },
    TLS13_MISSING: {
      title: "nginx: enable TLS 1.3",
      snippet: "ssl_protocols TLSv1.2 TLSv1.3;",
      docsUrl: "https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_protocols",
    },
  },
  Apache: {
    HYBRID_DEFAULT_MISSING: {
      title: "Apache: prefer X25519MLKEM768",
      snippet: "SSLOpenSSLConfCmd Groups X25519MLKEM768:X25519:prime256v1\nSSLProtocol all -SSLv3 -TLSv1 -TLSv1.1",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslopensslconfcmd",
    },
    HYBRID_NOT_DEFAULT: {
      title: "Apache: prefer X25519MLKEM768",
      snippet: "SSLOpenSSLConfCmd Groups X25519MLKEM768:X25519:prime256v1\n# List the hybrid group first so it is negotiated by default.",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslopensslconfcmd",
    },
    NO_HYBRID_KEX: {
      title: "Apache: enable X25519MLKEM768",
      snippet: "SSLOpenSSLConfCmd Groups X25519MLKEM768:X25519:prime256v1\n# Requires OpenSSL 3.5+ or equivalent.",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslopensslconfcmd",
    },
    LEGACY_TLS10: {
      title: "Apache: disable TLS 1.0",
      snippet: "SSLProtocol all -SSLv3 -TLSv1 -TLSv1.1",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslprotocol",
    },
    LEGACY_TLS11: {
      title: "Apache: disable TLS 1.1",
      snippet: "SSLProtocol all -SSLv3 -TLSv1 -TLSv1.1",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslprotocol",
    },
    TLS13_MISSING: {
      title: "Apache: enable TLS 1.3",
      snippet: "SSLProtocol all -SSLv3 -TLSv1 -TLSv1.1",
      docsUrl: "https://httpd.apache.org/docs/current/mod/mod_ssl.html#sslprotocol",
    },
  },
  Caddy: {
    HYBRID_DEFAULT_MISSING: {
      title: "Caddy: prefer X25519MLKEM768",
      snippet: "tls {\n  curves X25519MLKEM768 X25519 P-256\n}",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
    HYBRID_NOT_DEFAULT: {
      title: "Caddy: prefer X25519MLKEM768",
      snippet: "tls {\n  curves X25519MLKEM768 X25519 P-256\n}",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
    NO_HYBRID_KEX: {
      title: "Caddy: enable X25519MLKEM768",
      snippet: "tls {\n  curves X25519MLKEM768 X25519 P-256\n}\n# Requires a Caddy build with PQ support.",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
    LEGACY_TLS10: {
      title: "Caddy: disable TLS 1.0",
      snippet: "tls {\n  protocols tls1.2 tls1.3\n}",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
    LEGACY_TLS11: {
      title: "Caddy: disable TLS 1.1",
      snippet: "tls {\n  protocols tls1.2 tls1.3\n}",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
    TLS13_MISSING: {
      title: "Caddy: enable TLS 1.3",
      snippet: "tls {\n  protocols tls1.2 tls1.3\n}",
      docsUrl: "https://caddyserver.com/docs/caddyfile/directives/tls",
    },
  },
  HAProxy: {
    HYBRID_DEFAULT_MISSING: {
      title: "HAProxy: prefer X25519MLKEM768",
      snippet: "ssl-default-bind-curves X25519MLKEM768:X25519:prime256v1\nssl-default-bind-options ssl-min-ver TLSv1.2",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-curves",
    },
    HYBRID_NOT_DEFAULT: {
      title: "HAProxy: prefer X25519MLKEM768",
      snippet: "ssl-default-bind-curves X25519MLKEM768:X25519:prime256v1\n# List the hybrid group first so it is negotiated by default.",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-curves",
    },
    NO_HYBRID_KEX: {
      title: "HAProxy: enable X25519MLKEM768",
      snippet: "ssl-default-bind-curves X25519MLKEM768:X25519:prime256v1\n# Requires HAProxy built with OpenSSL 3.5+.",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-curves",
    },
    LEGACY_TLS10: {
      title: "HAProxy: disable TLS 1.0",
      snippet: "ssl-default-bind-options ssl-min-ver TLSv1.2 no-tls-tickets",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-options",
    },
    LEGACY_TLS11: {
      title: "HAProxy: disable TLS 1.1",
      snippet: "ssl-default-bind-options ssl-min-ver TLSv1.2 no-tls-tickets",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-options",
    },
    TLS13_MISSING: {
      title: "HAProxy: enable TLS 1.3",
      snippet: "ssl-default-bind-options ssl-min-ver TLSv1.2 no-tls-tickets",
      docsUrl: "https://docs.haproxy.org/dev/configuration.html#ssl-default-bind-options",
    },
  },
};

export function lookupRemediation(code: string, edge: string): Remediation {
  const lowerEdge = edge.toLowerCase();
  // Known CDN dashboard names first.
  if (EDGE_SNIPPETS[edge]?.[code]) {
    const r = EDGE_SNIPPETS[edge][code];
    return { code, ...r };
  }
  // Edge string sometimes is a server banner like "nginx/1.24.0".
  for (const server of Object.keys(SERVER_SNIPPETS)) {
    if (lowerEdge.includes(server.toLowerCase()) && SERVER_SNIPPETS[server][code]) {
      const r = SERVER_SNIPPETS[server][code];
      return { code, ...r };
    }
  }
  // Generic OpenSSL-style fallback.
  const generic = GENERIC[code];
  if (generic) return { code, ...generic };
  return { code, title: code, snippet: "No specific remediation snippet is available for this finding." };
}

export const FINDING_CODES = Object.keys(GENERIC);
