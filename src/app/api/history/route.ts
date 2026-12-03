import { NextResponse } from "next/server";
import { listScans } from "@/lib/history";

export const maxDuration = 30;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("target") ?? undefined;
  const scans = await listScans(target);
  return NextResponse.json({
    ok: true,
    scans: scans.map(({ id, target: t, scannedAt, grade, score, label, group, certSig, edge }) => ({
      id, target: t, scannedAt, grade, score, label, group, certSig, edge,
    })),
  });
}
