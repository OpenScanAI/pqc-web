// Stale-while-revalidate cache for PQ Chain Scorecard rankings.
//
// The data source is a static Vercel bundle, so a long TTL is fine. If the
// cached value is older than TTL_SECONDS we still serve it immediately and
// refresh in the background.

import { fetchQsafeRankings, type QsafeRankings } from "./qsafe";

export const TTL_SECONDS = 12 * 60 * 60; // 12 hours

const memory = new Map<string, { expires: number; data: QsafeRankings }>();
const MAX_MEMORY_ENTRIES = 2;

function cacheKey(): string {
  return "qsafe-rankings-v1";
}

function workersCache(): Cache | undefined {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default;
}

export async function getQsafeCached(now = Date.now()): Promise<QsafeRankings> {
  const key = cacheKey();
  const wc = workersCache();

  let cached: QsafeRankings | undefined;
  let stale = false;

  if (wc) {
    const hit = await wc.match(key).catch(() => undefined);
    if (hit) {
      const payload = (await hit.json()) as { fetchedAt: string };
      const ageSeconds = (now - new Date(payload.fetchedAt).getTime()) / 1000;
      cached = payload as QsafeRankings;
      stale = ageSeconds >= TTL_SECONDS;
    }
  } else {
    const entry = memory.get(key);
    if (entry) {
      cached = entry.data;
      stale = now >= entry.expires;
    }
  }

  if (cached && !stale) {
    return cached;
  }

  // Stale or missing: refresh in the background and return the stale value
  // immediately if we have one.
  const refresh = fetchQsafeRankings().then(async (fresh) => {
    await putQsafeCached(fresh, now);
    return fresh;
  });

  if (cached) {
    refresh.catch(() => undefined);
    return cached;
  }

  return refresh;
}

export async function putQsafeCached(data: QsafeRankings, now = Date.now()): Promise<void> {
  const key = cacheKey();
  const wc = workersCache();
  if (wc) {
    const res = new Response(JSON.stringify(data), {
      headers: {
        "content-type": "application/json",
        "cache-control": `public, max-age=${TTL_SECONDS}`,
      },
    });
    await wc.put(key, res).catch(() => undefined);
    return;
  }
  if (memory.size >= MAX_MEMORY_ENTRIES) {
    memory.delete(memory.keys().next().value as string);
  }
  memory.set(key, { expires: now + TTL_SECONDS * 1000, data });
}
