import { NextResponse } from "next/server";
import { createMonitor, listMonitors } from "@/lib/monitor";

const DOMAIN_RE =
  /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*$/;

function normalizeTarget(raw: string): string | null {
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  return DOMAIN_RE.test(host) ? host : null;
}

export async function GET() {
  const monitors = await listMonitors();
  return NextResponse.json({ ok: true, monitors: monitors.filter((m) => m.active) });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    target?: string;
    email?: string;
    webhookUrl?: string;
  } | null;

  const target = body?.target ? normalizeTarget(body.target) : null;
  if (!target) {
    return NextResponse.json({ ok: false, error: "Invalid target domain." }, { status: 400 });
  }

  if (!body?.email && !body?.webhookUrl) {
    return NextResponse.json(
      { ok: false, error: "Provide an email or webhook URL." },
      { status: 400 }
    );
  }

  try {
    const monitor = await createMonitor({
      target,
      email: body.email,
      webhookUrl: body.webhookUrl,
    });
    return NextResponse.json({ ok: true, monitor });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create monitor.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
