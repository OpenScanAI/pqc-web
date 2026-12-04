import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { getCached, putCached, TTL_SECONDS } from "@/lib/scan-cache";
import { parseTarget } from "@/lib/scan";

describe("scan cache (in-memory path)", () => {
  it("returns a stored value until the TTL passes, then nothing", async () => {
    await fc.assert(
      fc.asyncProperty(fc.domain(), fc.integer({ min: 0, max: TTL_SECONDS * 2000 }), async (host, dt) => {
        const t0 = 1_000_000_000_000;
        await putCached(host, { host }, t0);
        const got = await getCached<{ host: string }>(host, t0 + dt);
        return dt < TTL_SECONDS * 1000 ? got?.host === host : got === undefined;
      })
    );
  });
});

describe("parseTarget", () => {
  it("normalizes scheme, case, path and default port to one cache key", () => {
    fc.assert(
      fc.property(fc.domain(), fc.constantFrom("", "https://", "http://", "HTTPS://"), fc.constantFrom("", "/", "/a/b?c=1"), (d, scheme, path) => {
        const k = parseTarget(`${scheme}${d.toUpperCase()}${path}`).target;
        return k === `${d.toLowerCase()}:443` && parseTarget(`${d}:443`).target === k;
      })
    );
  });
  it("keeps an explicit port", () => {
    fc.assert(fc.property(fc.domain(), fc.integer({ min: 1, max: 65535 }), (d, p) => parseTarget(`${d}:${p}`).port === p));
  });
});

describe("scan cache (Workers Cache API path)", () => {
  it("stores through caches.default and reads it back", async () => {
    const store = new Map<string, Response>();
    const fake = {
      match: async (k: string) => store.get(k)?.clone(),
      put: async (k: string, r: Response) => void store.set(k, r),
    };
    (globalThis as Record<string, unknown>).caches = { default: fake };
    try {
      expect(await getCached("w.example:443")).toBeUndefined();
      await putCached("w.example:443", { grade: "A" });
      expect(await getCached<{ grade: string }>("w.example:443")).toEqual({ grade: "A" });
      const [, res] = [...store.entries()][0];
      expect(res.headers.get("cache-control")).toBe(`public, max-age=${TTL_SECONDS}`);
    } finally {
      delete (globalThis as Record<string, unknown>).caches;
    }
  });
});
