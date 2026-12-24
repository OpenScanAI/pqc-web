// Raw-TLS probe endpoint for the Workers deployment. Runs scan() on a Node
// host (Railway/Render, see railway.json) and is only reachable with the
// shared SCANNER_TOKEN. scan() applies the SSRF guard to the target.
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { scan, isWorkersRuntime, ScannerUnavailableError, TargetRefusedError } from "@/lib/scan";

export const maxDuration = 60;

function tokenOk(header: string | null): boolean {
  const expected = process.env.SCANNER_TOKEN;
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (isWorkersRuntime()) return NextResponse.json({ ok: false, error: "Not available here." }, { status: 501 });
  if (!tokenOk(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { host?: string; port?: number } | null;
  if (!body?.host || typeof body.host !== "string") {
    return NextResponse.json({ ok: false, error: "host is required." }, { status: 400 });
  }
  try {
    const port = Number.isInteger(body.port) && body.port! > 0 && body.port! < 65536 ? body.port : 443;
    return NextResponse.json(await scan(`${body.host}:${port}`));
  } catch (err) {
    if (err instanceof TargetRefusedError) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    if (err instanceof ScannerUnavailableError) return NextResponse.json({ ok: false, error: err.message }, { status: 503 });
    return NextResponse.json({ ok: false, error: "Probe failed." }, { status: 502 });
  }
}
