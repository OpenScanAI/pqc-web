import { NextResponse } from "next/server";
import { createHistoryStore } from "@/lib/history";

export const maxDuration = 30;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const store = await createHistoryStore().catch(() => null);
  const scan = await store?.get(id).catch(() => undefined);
  if (!scan) {
    return NextResponse.json({ ok: false, error: "Scan not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, scan });
}
