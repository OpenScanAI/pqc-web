import { NextResponse } from "next/server";
import { resolvePublic, parseTarget, TargetRefusedError } from "@/lib/scan";
import { scanSsh } from "@/lib/ssh";
import { clientKey } from "@/lib/client-key";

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

const ALLOWED_PORTS = new Set([22, 2222]);

export async function POST(request: Request) {
  const client = clientKey(request);
  if (rateLimited(client)) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as { target?: string } | null;
  const raw = body?.target?.trim() ?? "";
  if (!raw) {
    return NextResponse.json({ ok: false, error: "Target is required." }, { status: 400 });
  }

  const withoutScheme = raw.replace(/^ssh:\/\//, "");
  const { host, port, target } = parseTarget(withoutScheme);
  if (!ALLOWED_PORTS.has(port)) {
    return NextResponse.json(
      { ok: false, error: "Only SSH ports 22 and 2222 are allowed." },
      { status: 400 }
    );
  }

  const resolution = await resolvePublic(host);
  if (!resolution.ok || !resolution.addresses) {
    return NextResponse.json(
      { ok: false, error: resolution.reason ?? "Host could not be resolved." },
      { status: 400 }
    );
  }

  try {
    const pin = { host, addr: resolution.addresses[0] };
    const result = await scanSsh(pin, port);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof TargetRefusedError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "SSH scan failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
