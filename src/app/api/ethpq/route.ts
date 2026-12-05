import { NextResponse } from "next/server";
import { getEthpqData } from "@/lib/ethpq";

export const maxDuration = 30;

export async function GET() {
  const data = await getEthpqData();
  if (!data.ok) {
    return NextResponse.json({ ok: false, error: data.error }, { status: 502 });
  }
  return NextResponse.json({
    ok: true,
    stats: data.stats,
    contributors: data.contributors,
    recentResults: data.recentResults,
    allResults: data.allResults,
    activity: data.activity,
    tracks: data.tracks,
    bounty: data.bounty,
  });
}
