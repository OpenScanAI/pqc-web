import { NextResponse } from "next/server";
import { createHistoryStore } from "@/lib/history";

export const maxDuration = 30;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("target") ?? undefined;
  const store = await createHistoryStore().catch(() => null);
  const scans = await store?.list(target).catch(() => []);
  return NextResponse.json({
    ok: true,
    scans: (scans ?? []).map(({ id, target: t, scannedAt, grade, score, label, group, certSig, edge }) => ({
      id, target: t, scannedAt, grade, score, label, group, certSig, edge,
    })),
  });
}
