import { NextResponse } from "next/server";
import { getScan } from "@/lib/history";

export const maxDuration = 30;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const scan = await getScan(id);
  if (!scan) {
    return NextResponse.json({ ok: false, error: "Scan not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, scan });
}
