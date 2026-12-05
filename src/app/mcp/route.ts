import { NextResponse } from "next/server";
import { scan, parseTarget, ScannerUnavailableError, TargetRefusedError } from "@/lib/scan";
import { assess } from "@/lib/assess";
import { clientKey } from "@/lib/client-key";
import { getScan, saveScan, type StoredScan } from "@/lib/history";
import { diffScans } from "@/lib/diff";
import { getQsafeCached } from "@/lib/qsafe-cache";
import type { ScanResult } from "@/lib/scan";
import type { Assessment } from "@/lib/assess";

export const maxDuration = 60;

interface StoredScanData {
  scan: ScanResult;
  assessment: Assessment;
}

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 6;
const rateState = new Map<string, number[]>();

function rateLimited(client: string): boolean {
  if (rateState.size > 10_000) {
    const now = Date.now();
    for (const [k, hits] of rateState) {
      if (hits.every((t) => now - t >= RATE_WINDOW_MS)) rateState.delete(k);
    }
  }
  const now = Date.now();
  const hits = (rateState.get(client) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) return true;
  hits.push(now);
  rateState.set(client, hits);
  return false;
}

const DOMAIN_RE =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*$/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//;

function validateTarget(raw: string): { target?: string; error?: string } {
  if (!raw) return { error: "Domain is required." };
  const value = raw.trim().toLowerCase();
  const hasScheme = SCHEME_RE.test(value);
  let host = value.replace(SCHEME_RE, "").split("/")[0];
  if (host.includes(":") && !host.startsWith("[")) {
    const idx = host.lastIndexOf(":");
    const port = host.slice(idx + 1);
    if (/^\d+$/.test(port) && +port >= 1 && +port <= 65535) host = host.slice(0, idx);
    else return { error: "Invalid port." };
  }
  if (!DOMAIN_RE.test(host)) return { error: "Invalid domain name." };
  return { target: hasScheme ? value : `https://${host}` };
}

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function jsonResult(value: unknown) {
  return textResult(JSON.stringify(value, null, 2));
}

const TOOLS = [
  {
    name: "scan_host",
    description: "Run a post-quantum TLS readiness scan against a public host.",
    inputSchema: {
      type: "object" as const,
      properties: { host: { type: "string", description: "Domain or URL to scan" } },
      required: ["host"],
    },
  },
  {
    name: "get_scan",
    description: "Retrieve a previously stored scan by its ID.",
    inputSchema: {
      type: "object" as const,
      properties: { id: { type: "string", description: "Scan ID" } },
      required: ["id"],
    },
  },
  {
    name: "compare_scans",
    description: "Compare two stored scans of the same host and list what changed.",
    inputSchema: {
      type: "object" as const,
      properties: {
        currentId: { type: "string", description: "ID of the newer scan" },
        previousId: { type: "string", description: "ID of the older scan" },
      },
      required: ["currentId", "previousId"],
    },
  },
  {
    name: "explain_finding",
    description: "Explain a PQC finding rule by its stable rule ID.",
    inputSchema: {
      type: "object" as const,
      properties: { ruleId: { type: "string", description: "Rule ID such as PQA001" } },
      required: ["ruleId"],
    },
  },
  {
    name: "get_qsafe_index",
    description: "List the PQ Chain Scorecard blockchain quantum-security rankings.",
    inputSchema: {
      type: "object" as const,
      properties: {
        tier: {
          type: "string",
          description: "Optional tier filter: quantum-ready, hardening, at-risk, critical",
        },
      },
    },
  },
  {
    name: "get_chain_score",
    description: "Get the PQ Chain Scorecard score and posture for a single blockchain.",
    inputSchema: {
      type: "object" as const,
      properties: { chain: { type: "string", description: "Chain ID or name, e.g. ethereum or Ethereum" } },
      required: ["chain"],
    },
  },
];

const EXPLANATIONS: Record<string, string> = {
  PQA001: "TLS 1.0 is still accepted. Disable it at the host or CDN.",
  PQA002: "TLS 1.1 is still accepted. Disable it at the host or CDN.",
  PQA003: "TLS 1.0 is rejected. Good - this legacy protocol is off.",
  PQA004: "TLS 1.1 is rejected. Good - this legacy protocol is off.",
  PQA005: "TLS 1.3 is accepted. Good - the endpoint supports modern TLS.",
  PQA006: "TLS 1.3 was not accepted. Enable TLS 1.3 on the endpoint.",
  PQA007: "The default handshake used a hybrid post-quantum key exchange group.",
  PQA008:
    "The server supports hybrid post-quantum key exchange but the default handshake used a classical group. Prefer the hybrid group.",
  PQA009:
    "No hybrid post-quantum key exchange was negotiated. Enable X25519MLKEM768 at the host or CDN.",
  PQA010:
    "Classical X25519 is still accepted as a fallback. This is normal for older clients; do not remove it yet.",
  PQA011:
    "Certificate signature is classical. Public CAs do not generally issue post-quantum certificates yet; track CA/B progress.",
};

async function handleToolCall(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "scan_host": {
      const host = String(args.host ?? "");
      const { target, error } = validateTarget(host);
      if (error || !target) return textResult(`Validation error: ${error ?? "Invalid target."}`);

      try {
        const result = await scan(target);
        const assessment = assess(result);
        const id = crypto.randomUUID().slice(0, 10);
        const payload = { ok: true as const, id, scannedAt: new Date().toISOString(), ...result, assessment };

        const entry: StoredScan = {
          id,
          target: result.target,
          scannedAt: payload.scannedAt,
          grade: assessment.grade,
          score: assessment.score,
          label: assessment.label,
          group: result.handshake.group,
          certSig: result.certSig,
          edge: result.edge,
          data: payload,
        };
        await saveScan(entry).catch(() => undefined);

        return jsonResult({ id, target: result.target, grade: assessment.grade, score: assessment.score, label: assessment.label, findings: [...assessment.drop, ...assessment.upgrade, ...assessment.later, ...assessment.fine] });
      } catch (err) {
        if (err instanceof TargetRefusedError) return textResult(`Target refused: ${err.message}`);
        if (err instanceof ScannerUnavailableError) return textResult(`Scanner unavailable: ${err.message}`);
        return textResult(`Scan failed: ${err instanceof Error ? err.message : "unknown error"}`);
      }
    }

    case "get_scan": {
      const id = String(args.id ?? "");
      const stored = await getScan(id);
      if (!stored) return textResult(`Scan ${id} not found.`);
      const data = stored.data as Record<string, unknown>;
      return jsonResult({ id: stored.id, target: stored.target, scannedAt: stored.scannedAt, grade: stored.grade, score: stored.score, ...data });
    }

    case "compare_scans": {
      const currentId = String(args.currentId ?? "");
      const previousId = String(args.previousId ?? "");
      const current = await getScan(currentId);
      const previous = await getScan(previousId);
      if (!current) return textResult(`Scan ${currentId} not found.`);
      if (!previous) return textResult(`Scan ${previousId} not found.`);

      const currentData = (current.data as unknown) as StoredScanData;
      const previousData = (previous.data as unknown) as StoredScanData;
      const currentScan = currentData.scan;
      const currentAssessment = currentData.assessment;
      const previousScan = previousData.scan;
      const previousAssessment = previousData.assessment;

      const changes = diffScans({
        previous: { scan: previousScan, assessment: previousAssessment },
        current: { scan: currentScan, assessment: currentAssessment },
      });
      return jsonResult({ currentId, previousId, changes });
    }

    case "explain_finding": {
      const ruleId = String(args.ruleId ?? "");
      const explanation = EXPLANATIONS[ruleId];
      if (!explanation) return textResult(`No explanation found for rule ${ruleId}.`);
      return textResult(explanation);
    }

    case "get_qsafe_index": {
      const data = await getQsafeCached();
      let chains = data.chains;
      const tier = String(args.tier ?? "").trim().toLowerCase();
      if (tier) {
        const valid = ["quantum-ready", "hardening", "at-risk", "critical"];
        if (!valid.includes(tier)) {
          return textResult(`Invalid tier "${tier}". Use one of: ${valid.join(", ")}.`);
        }
        chains = chains.filter((c) => c.tier === tier);
      }
      return jsonResult({
        count: chains.length,
        fetchedAt: data.fetchedAt,
        chains: chains.map((c) => ({
          rank: c.rank,
          name: c.name,
          symbol: c.symbol,
          pqScore: c.pqScore,
          tier: c.tier,
          signature: c.signature,
          proofSystem: c.proofSystem,
          quantumRisk: c.quantumRisk,
        })),
      });
    }

    case "get_chain_score": {
      const query = String(args.chain ?? "").trim().toLowerCase();
      if (!query) return textResult("Chain is required.");
      const data = await getQsafeCached();
      const chain = data.chains.find(
        (c) => c.id === query || c.name.toLowerCase() === query || c.symbol.toLowerCase() === query
      );
      if (!chain) return textResult(`Chain "${args.chain}" not found in PQ Chain Scorecard.`);
      return jsonResult({
        name: chain.name,
        symbol: chain.symbol,
        rank: chain.rank,
        pqScore: chain.pqScore,
        tier: chain.tier,
        signature: chain.signature,
        proofSystem: chain.proofSystem,
        quantumRisk: chain.quantumRisk,
        why: chain.why,
        roadmap: chain.roadmap,
        fetchedAt: data.fetchedAt,
      });
    }

    default:
      return textResult(`Unknown tool: ${name}`);
  }
}

export async function POST(request: Request) {
  const client = clientKey(request);
  if (rateLimited(client)) {
    return NextResponse.json(
      { jsonrpc: "2.0", error: { code: -32000, message: "Rate limit exceeded. Wait a minute and try again." }, id: null },
      { status: 429 }
    );
  }

  let body: { jsonrpc?: string; method?: string; params?: Record<string, unknown>; id?: string | number | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null },
      { status: 400 }
    );
  }

  const id = body.id ?? null;
  if (body.jsonrpc !== "2.0" || !body.method) {
    return NextResponse.json({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid Request" }, id }, { status: 400 });
  }

  switch (body.method) {
    case "initialize": {
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          serverInfo: { name: "pqcscanx-mcp", version: "0.1.0" },
        },
      });
    }

    case "tools/list": {
      return NextResponse.json({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    }

    case "tools/call": {
      const params = body.params ?? {};
      const name = String(params.name ?? "");
      const args = (params.arguments as Record<string, unknown>) ?? {};
      const result = await handleToolCall(name, args);
      return NextResponse.json({ jsonrpc: "2.0", id, result });
    }

    default:
      return NextResponse.json({ jsonrpc: "2.0", error: { code: -32601, message: `Method not found: ${body.method}` }, id }, { status: 400 });
  }
}
