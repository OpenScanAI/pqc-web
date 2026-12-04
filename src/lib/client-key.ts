// The first X-Forwarded-For entry is whatever the client sent, so it cannot
// key a rate limit. Prefer the address set by the edge: CF-Connecting-IP on
// Cloudflare, else the last X-Forwarded-For hop (appended by our own proxy).
export function clientKey(request: Request): string {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const hops = xff.split(",").map((h) => h.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return "unknown";
}
