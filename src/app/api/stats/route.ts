import { NextResponse } from "next/server";
import { listScans } from "@/lib/history";
import { aggregateStats } from "@/lib/stats";

export const maxDuration = 30;

export async function GET() {
  return NextResponse.json({ ok: true, days: aggregateStats(await listScans()) });
}
