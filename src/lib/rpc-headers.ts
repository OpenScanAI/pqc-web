// HTTP security header analysis for RPC endpoints.
// Verdicts are calibrated for JSON-RPC APIs: CSP and framing headers are
// informational there, HSTS and wildcard CORS are real findings.

export type HeaderStatus = "good" | "warn" | "bad" | "info";

export interface HeaderFinding {
  header: string;
  status: HeaderStatus;
  value?: string;
  note: string;
}

export function analyzeHeaders(headers: Headers): HeaderFinding[] {
  const findings: HeaderFinding[] = [];
  const get = (name: string) => headers.get(name) ?? undefined;

  const hsts = get("strict-transport-security");
  if (!hsts) {
    findings.push({
      header: "Strict-Transport-Security",
      status: "warn",
      note: "Missing. Clients are not pinned to HTTPS; a first visit over plain HTTP could be intercepted.",
    });
  } else {
    const maxAge = /max-age=(\d+)/i.exec(hsts)?.[1];
    const seconds = maxAge ? Number(maxAge) : 0;
    if (seconds < 15552000) {
      findings.push({
        header: "Strict-Transport-Security",
        status: "warn",
        value: hsts,
        note: "Present but max-age is under 180 days. Raise it so the HTTPS pin survives long absences.",
      });
    } else {
      findings.push({
        header: "Strict-Transport-Security",
        status: "good",
        value: hsts,
        note: "HTTPS is enforced for returning clients.",
      });
    }
  }

  const acao = get("access-control-allow-origin");
  if (acao === "*") {
    findings.push({
      header: "Access-Control-Allow-Origin",
      status: "warn",
      value: acao,
      note: "Any website can call this endpoint from a visitor's browser. Fine for read-only public RPCs by design; risky if the key or method set is sensitive.",
    });
  } else if (acao) {
    findings.push({
      header: "Access-Control-Allow-Origin",
      status: "good",
      value: acao,
      note: "Browser access is restricted to specific origins.",
    });
  } else {
    findings.push({
      header: "Access-Control-Allow-Origin",
      status: "info",
      note: "Not set. Browsers block cross-origin reads by default; server-to-server calls are unaffected.",
    });
  }

  const csp = get("content-security-policy");
  findings.push(
    csp
      ? { header: "Content-Security-Policy", status: "good", value: csp, note: "Present." }
      : {
          header: "Content-Security-Policy",
          status: "info",
          note: "Not set. Limited impact for a pure JSON-RPC API that serves no HTML.",
        }
  );

  const xcto = get("x-content-type-options");
  findings.push(
    xcto?.toLowerCase() === "nosniff"
      ? { header: "X-Content-Type-Options", status: "good", value: xcto, note: "MIME sniffing disabled." }
      : { header: "X-Content-Type-Options", status: "info", value: xcto, note: "Not set to nosniff." }
  );

  const server = get("server");
  if (server) {
    findings.push({
      header: "Server",
      status: "info",
      value: server,
      note: "Identifies the edge software terminating TLS for this endpoint.",
    });
  }

  const wwwAuth = get("www-authenticate");
  if (wwwAuth) {
    findings.push({
      header: "WWW-Authenticate",
      status: "info",
      value: wwwAuth,
      note: "Endpoint requires authentication.",
    });
  }

  const rateHeaders = ["x-ratelimit-limit", "x-ratelimit-remaining", "retry-after"].filter((h) => get(h));
  if (rateHeaders.length > 0) {
    findings.push({
      header: "Rate limiting",
      status: "good",
      value: rateHeaders.join(", "),
      note: "The endpoint advertises request rate limits.",
    });
  }

  return findings;
}
