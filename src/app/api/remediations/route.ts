import { NextResponse } from "next/server";
import { listItems, trackItem } from "@/lib/tracking";
import { SNIPPETS } from "@/lib/remediation";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("target") ?? undefined;
  return NextResponse.json({ ok: true, items: await listItems(target) });
}

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const target = typeof b?.target === "string" ? b.target.trim().toLowerCase().slice(0, 253) : "";
  const findingCode = typeof b?.findingCode === "string" ? b.findingCode : "";
  const owner = typeof b?.owner === "string" ? b.owner.trim().slice(0, 100) : "";
  const due = typeof b?.due === "string" ? b.due : "";
  if (!target || !(findingCode in SNIPPETS) || !owner || !DATE_RE.test(due) || isNaN(Date.parse(due))) {
    return NextResponse.json({ ok: false, error: "target, a known findingCode, owner and a YYYY-MM-DD due date are required." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, item: await trackItem({ target, findingCode, owner, due }) });
}
