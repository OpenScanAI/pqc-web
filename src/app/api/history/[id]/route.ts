import { NextResponse } from "next/server";
import { getScan } from "@/lib/history";
import { toSarif, toCsv, toHtml } from "@/lib/export";
import { toCbom } from "@/lib/cbom";
import type { StoredPayload } from "@/lib/diff";

export const maxDuration = 30;

const FORMATS = ["json", "sarif", "csv", "html", "cbom"] as const;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  if (!(FORMATS as readonly string[]).includes(format)) {
    return NextResponse.json({ ok: false, error: `format must be one of ${FORMATS.join(", ")}.` }, { status: 400 });
  }
  const scan = await getScan(id);
  if (!scan) {
    return NextResponse.json({ ok: false, error: "Scan not found." }, { status: 404 });
  }
  if (format === "json") return NextResponse.json({ ok: true, scan });

  // RPC scans nest the TLS result under `tls`; domain scans are flat.
  const data = scan.data as Record<string, unknown>;
  const payload = (scan.kind === "rpc"
    ? { ...(data.tls as object), target: data.target, assessment: data.assessment, scannedAt: data.scannedAt }
    : data) as unknown as StoredPayload;

  const file = (body: string, type: string, ext: string) =>
    new Response(body, {
      headers: { "content-type": `${type}; charset=utf-8`, "content-disposition": `attachment; filename="pqc-${scan.id}.${ext}"` },
    });
  switch (format) {
    case "sarif": return file(JSON.stringify(toSarif(payload), null, 2), "application/sarif+json", "sarif");
    case "csv": return file(toCsv(payload), "text/csv", "csv");
    case "cbom": return file(JSON.stringify(toCbom(payload), null, 2), "application/vnd.cyclonedx+json", "cbom.json");
    default: return file(toHtml(payload), "text/html", "html");
  }
}
