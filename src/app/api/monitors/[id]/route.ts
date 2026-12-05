import { NextResponse } from "next/server";
import { deactivateMonitor } from "@/lib/monitor";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const monitor = await deactivateMonitor(id);
  if (!monitor) {
    return NextResponse.json({ ok: false, error: "Monitor not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, monitor });
}
