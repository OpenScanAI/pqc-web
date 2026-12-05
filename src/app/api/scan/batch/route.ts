import { NextResponse } from "next/server";
import { scan, parseTarget, ScannerUnavailableError, TargetRefusedError } from "@/lib/scan";
import { assess } from "@/lib/assess";
import { createBatch, updateBatchHost } from "@/lib/batch";
import { clientKey } from "@/lib/client-key";

export const maxDuration = 120;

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

function parseDomains(raw: unknown): { domains: string[]; errors: string[] } {
  let list: string[] = [];
  if (typeof raw === "string") {
    list = raw.split(/[\n,]+/).map((s) => s.trim());
  } else if (Array.isArray(raw)) {
    list = raw.map((s) => String(s).trim());
  }

  const domains: string[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const item of list) {
    if (!item) continue;
    let host = item.toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    if (host.includes(":") && !host.startsWith("[")) {
      const idx = host.lastIndexOf(":");
      host = host.slice(0, idx);
    }
    if (!DOMAIN_RE.test(host)) {
      errors.push(`Invalid domain: ${item}`);
      continue;
    }
    if (seen.has(host)) continue;
    seen.add(host);
    domains.push(host);
  }

  return { domains, errors };
}

async function scanWithLimit(batchId: string, domains: string[], concurrency: number) {
  const queue = [...domains];
  const running = new Set<Promise<void>>();

  async function runOne(domain: string) {
    await updateBatchHost(batchId, domain, { status: "scanning" });
    try {
      const result = await scan(domain);
      const assessment = assess(result);
      await updateBatchHost(batchId, domain, {
        status: "done",
        result: {
          target: result.target,
          grade: assessment.grade,
          score: assessment.score,
          summary: assessment.summary,
        },
      });
    } catch (err) {
      await updateBatchHost(batchId, domain, {
        status: "failed",
        result: {
          error: err instanceof Error ? err.message : "Scan failed",
        },
      });
    }
  }

  async function worker() {
    while (queue.length > 0) {
      const domain = queue.shift();
      if (!domain) break;
      await runOne(domain);
    }
  }

  for (let i = 0; i < concurrency; i++) {
    running.add(worker());
  }
  await Promise.all(running);
}

export async function POST(request: Request) {
  const client = clientKey(request);
  if (rateLimited(client)) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as { domains?: unknown } | null;
  const { domains, errors } = parseDomains(body?.domains);

  if (domains.length === 0) {
    return NextResponse.json(
      { ok: false, error: errors[0] ?? "No valid domains provided." },
      { status: 400 }
    );
  }

  if (domains.length > 25) {
    return NextResponse.json(
      { ok: false, error: "Maximum 25 domains per batch." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID().slice(0, 10);
  await createBatch(id, domains);

  // Start scanning in the background; the client polls GET /api/scan/batch/[id].
  scanWithLimit(id, domains, 4).catch(() => undefined);

  return NextResponse.json({ ok: true, id, total: domains.length, warnings: errors });
}
