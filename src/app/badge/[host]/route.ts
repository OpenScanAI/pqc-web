import { listScans } from "@/lib/history";

const COLORS: Record<string, string> = { A: "#2e9d5b", B: "#d4a017", C: "#d9534f", UNKNOWN: "#8a8f98" };

export function badgeSvg(grade: string): string {
  const color = COLORS[grade] ?? COLORS.UNKNOWN;
  const text = grade === "UNSCANNED" ? "unscanned" : grade === "UNKNOWN" ? "unknown" : `grade ${grade}`;
  const w = 7 * text.length + 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${96 + w}" height="20" role="img" aria-label="PQC readiness: ${text}">
<rect width="96" height="20" fill="#3b3f46"/><rect x="96" width="${w}" height="20" fill="${color}"/>
<g fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle"><text x="48" y="14">PQC readiness</text><text x="${96 + w / 2}" y="14">${text}</text></g></svg>`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ host: string }> }) {
  const raw = (await params).host.replace(/\.svg$/i, "").toLowerCase();
  // Only plain host[:port] names; anything else is simply "unscanned".
  const valid = /^[a-z0-9.-]{1,253}(:\d{1,5})?$/.test(raw);
  const target = raw.includes(":") ? raw : `${raw}:443`;
  const latest = valid ? (await listScans(target).catch(() => [])).find((s) => !s.kind) : undefined;
  return new Response(badgeSvg(latest?.grade ?? "UNSCANNED"), {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
