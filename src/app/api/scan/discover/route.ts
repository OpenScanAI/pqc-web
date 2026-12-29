import { NextResponse } from "next/server";
import { discoverSubdomains } from "@/lib/ct";
import { clientKey } from "@/lib/client-key";

export const maxDuration = 30;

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

// An apex domain: at least one dot, letters/digits/hyphens only.
const APEX_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export async function GET(request: Request) {
  if (rateLimited(clientKey(request))) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Wait a minute and try again." },
      { status: 429 }
    );
  }
  const domain = (new URL(request.url).searchParams.get("domain") ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];
  if (!APEX_RE.test(domain)) {
    return NextResponse.json({ ok: false, error: "Enter a valid domain, such as example.com." }, { status: 400 });
  }
  try {
    const { names, truncated } = await discoverSubdomains(domain);
    return NextResponse.json({ ok: true, domain, names, truncated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Certificate Transparency lookup failed." },
      { status: 502 }
    );
  }
}
