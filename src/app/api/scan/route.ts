import { NextResponse } from "next/server";
import { scan, resolvePublic } from "@/lib/scan";
import { assess } from "@/lib/assess";

export const maxDuration = 60;

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 6;
const rateState = new Map<string, number[]>();

function rateLimited(client: string): boolean {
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
  const client =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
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

  const hostOnly = target
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  const resolution = await resolvePublic(hostOnly);
  if (!resolution.ok) {
    return NextResponse.json({ ok: false, error: resolution.reason }, { status: 400 });
  }

  try {
    const result = await scan(target);
    return NextResponse.json({
      ok: true,
      id: crypto.randomUUID().slice(0, 10),
      scannedAt: new Date().toISOString(),
      ...result,
      assessment: assess(result),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
