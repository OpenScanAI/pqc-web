import { NextResponse } from "next/server";
import { getScan } from "@/lib/history";
import { buildExport, isExportFormat, mimeType, type ExportFormat } from "@/lib/export";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

export const maxDuration = 30;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const format: ExportFormat = isExportFormat(searchParams.get("format") ?? "json")
    ? (searchParams.get("format") as ExportFormat)
    : "json";

  const stored = await getScan(id);
  if (!stored) {
    return NextResponse.json({ ok: false, error: "Scan not found." }, { status: 404 });
  }

  const data = stored.data as Record<string, unknown>;
  const assessment =
    (data.assessment as ReturnType<typeof assess>) ??
    assess((data as unknown) as ScanResult);

  const payload = buildExport(format, {
    id: stored.id,
    target: stored.target,
    scannedAt: stored.scannedAt,
    scan: (data as unknown) as ScanResult,
    assessment,
    previous: (data.previous as { id: string; scannedAt: string; grade: string; score: number } | null) ?? null,
  });

  return new NextResponse(payload, {
    headers: {
      "Content-Type": `${mimeType(format)}; charset=utf-8`,
      "Content-Disposition": `attachment; filename="pqcscanx-${id}.${format === "sarif" ? "sarif" : format}"`,
    },
  });
}
