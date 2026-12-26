import { NextResponse } from "next/server";
import { getBatch, batchProgress, batchToCsv } from "@/lib/batch";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format");

  const batch = await getBatch(id);
  if (!batch) {
    return NextResponse.json({ ok: false, error: "Batch not found." }, { status: 404 });
  }

  if (format === "csv") {
    const csv = batchToCsv(batch);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="pqcscanx-batch-${id}.csv"`,
      },
    });
  }

  const progress = batchProgress(batch);
  return NextResponse.json({ ok: true, batch, progress });
}
