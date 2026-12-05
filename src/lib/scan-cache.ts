// Short-lived cache of scan responses, keyed by normalized target.
//
// A repeat scan of the same host within TTL_SECONDS returns the stored
// response instead of opening nine new TLS connections to the target (and
// spending a Cloudflare Radar API call). On Workers the Cache API is shared
// by every isolate in a data centre; elsewhere an in-process map is used.
export const TTL_SECONDS = 300;

const memory = new Map<string, { expires: number; body: string }>();
const MAX_MEMORY_ENTRIES = 1000;

function cacheKey(target: string): string {
  return `https://scan-cache.pqcscanx.invalid/v1/${encodeURIComponent(target)}`;
}

function workersCache(): Cache | undefined {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default;
}

export async function getCached<T>(target: string, now = Date.now()): Promise<T | undefined> {
  const wc = workersCache();
  if (wc) {
    const hit = await wc.match(cacheKey(target)).catch(() => undefined);
    return hit ? ((await hit.json()) as T) : undefined;
  }
  const entry = memory.get(target);
  if (!entry) return undefined;
  if (entry.expires <= now) {
    memory.delete(target);
    return undefined;
  }
  return JSON.parse(entry.body) as T;
}

export async function putCached(target: string, value: unknown, now = Date.now()): Promise<void> {
  const body = JSON.stringify(value);
  const wc = workersCache();
  if (wc) {
    const res = new Response(body, {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${TTL_SECONDS}` },
    });
    await wc.put(cacheKey(target), res).catch(() => undefined);
    return;
  }
  if (memory.size >= MAX_MEMORY_ENTRIES) {
    for (const [k, v] of memory) if (v.expires <= now) memory.delete(k);
    if (memory.size >= MAX_MEMORY_ENTRIES) memory.delete(memory.keys().next().value as string);
  }
  memory.set(target, { expires: now + TTL_SECONDS * 1000, body });
}
