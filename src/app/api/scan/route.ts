import { NextResponse } from "next/server";
import { scan, parseTarget, ScannerUnavailableError, TargetRefusedError } from "@/lib/scan";
import { getCached, putCached } from "@/lib/scan-cache";
import { assess } from "@/lib/assess";
import { clientKey } from "@/lib/client-key";
import { saveScan, listScans, type StoredScan } from "@/lib/history";
import { diffScans } from "@/lib/diff";

export const maxDuration = 60;

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 6;
const rateState = new Map<string, number[]>();

function rateLimited(client: string): boolean {
  if (rateState.size > 10_000) {
    // Drop idle clients so the map cannot grow without bound.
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

function validateTarget(raw: string): { target?: string; error?: string } {
  if (!raw) return { error: "Domain is required." };
  let host = raw.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  if (host.includes(":") && !host.startsWith("[")) {
    const idx = host.lastIndexOf(":");
    const port = host.slice(idx + 1);
    if (/^\d+$/.test(port) && +port >= 1 && +port <= 65535) host = host.slice(0, idx);
    else return { error: "Invalid port." };
  }
  if (!DOMAIN_RE.test(host)) return { error: "Invalid domain name." };
  return { target: raw.trim() };
}

export async function POST(request: Request) {
  const client = clientKey(request);
  if (rateLimited(client)) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as { domain?: string } | null;
  const { target, error } = validateTarget(body?.domain ?? "");
  if (error || !target) {
    return NextResponse.json({ ok: false, error: error ?? "Invalid target." }, { status: 400 });
  }

  const key = parseTarget(target).target;
  const cached = await getCached<Record<string, unknown>>(key).catch(() => undefined);
  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  try {
    const result = await scan(target);
    const assessment = assess(result);
    const id = crypto.randomUUID().slice(0, 10);
    const payload = {
      ok: true as const,
      id,
      scannedAt: new Date().toISOString(),
      ...result,
      assessment,
    };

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
    const stored = await listScans(result.target).catch(() => [] as StoredScan[]);
    const previous = stored[0];
    await saveScan(entry).catch(() => undefined);

    const previousData = previous?.data as Record<string, unknown> | undefined;
    const previousScan = previousData ? ((previousData as unknown) as { scan: Parameters<typeof assess>[0]; assessment: ReturnType<typeof assess> }).scan : undefined;
    const previousAssessment = previousData ? ((previousData as unknown) as { scan: Parameters<typeof assess>[0]; assessment: ReturnType<typeof assess> }).assessment : undefined;
    const changes = previousScan && previousAssessment
      ? diffScans({ previous: { scan: previousScan, assessment: previousAssessment }, current: { scan: result, assessment } })
      : [];

    const response = {
      ...payload,
      previous: previous
        ? { id: previous.id, scannedAt: previous.scannedAt, grade: previous.grade, score: previous.score }
        : null,
      changes,
    };
    await putCached(key, response).catch(() => undefined);
    return NextResponse.json({ ...response, cached: false });
  } catch (err) {
    if (err instanceof TargetRefusedError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    if (err instanceof ScannerUnavailableError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 503 });
    }
    const message = err instanceof Error ? err.message : "Scan failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
