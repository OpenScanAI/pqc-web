import { NextResponse } from "next/server";
import { rpcScan, rpcTarget, validateRpcUrl } from "@/lib/rpc-scan";
import { ScannerUnavailableError, TargetRefusedError } from "@/lib/scan";
import { getCached, putCached } from "@/lib/scan-cache";
import { clientKey } from "@/lib/client-key";
import { saveScan, listScans, type StoredScan } from "@/lib/history";

export const maxDuration = 60;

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

export async function POST(request: Request) {
  const client = clientKey(request);
  if (rateLimited(client)) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as { url?: string } | null;
  const { host, port, path, error } = validateRpcUrl(body?.url ?? "");
  if (error || !host || !port || !path) {
    return NextResponse.json({ ok: false, error: error ?? "Invalid RPC URL." }, { status: 400 });
  }

  const key = `rpc:${rpcTarget(host, port, path)}`;
  const cached = await getCached<Record<string, unknown>>(key).catch(() => undefined);
  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  try {
    const result = await rpcScan(body!.url!);
    const id = crypto.randomUUID().slice(0, 10);
    // Headers instances are not JSON-serializable; drop them from the wire.
    const { headers: _rpcHeaders, ...rpcPublic } = result.rpc;
    const payload = { ...result, rpc: rpcPublic, id };

    const entry: StoredScan = {
      id,
      kind: "rpc",
      target: result.target,
      scannedAt: result.scannedAt,
      grade: result.assessment.grade,
      score: result.assessment.score,
      label: result.assessment.label,
      group: result.tls.handshake.group,
      certSig: result.cert?.signatureAlgorithm || result.tls.certSig,
      edge: result.tls.edge,
      data: payload,
    };
    const stored = await listScans(result.target).catch(() => [] as StoredScan[]);
    const previous = stored.find((s) => s.kind === "rpc");
    await saveScan(entry).catch(() => undefined);

    const response = {
      ...payload,
      previous: previous
        ? { id: previous.id, scannedAt: previous.scannedAt, grade: previous.grade, score: previous.score }
        : null,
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
