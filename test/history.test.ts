import { describe, it, expect, beforeEach } from "vitest";
import { FileHistory, D1History, type StoredScan, type D1Database } from "@/lib/history";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

function makeEntry(
  id: string,
  target = "example.com:443",
  scannedAt = "2026-01-01T00:00:00.000Z"
): StoredScan {
  return {
    id,
    target,
    scannedAt,
    grade: "A",
    score: 100,
    label: "PQC Ready",
    group: "X25519MLKEM768",
    certSig: "ecdsa-with-SHA256",
    edge: "Cloudflare",
    data: { ok: true },
  };
}

// Minimal in-memory D1 mock that implements the subset of the API we use.
function createMockD1() {
  const rows: Record<string, unknown>[] = [];
  return {
    prepare(query: string) {
      return {
        bind(...values: unknown[]) {
          const params = values;
          return {
            async all<T = Record<string, unknown>>() {
              if (/SELECT \* FROM scans/i.test(query)) {
                const targetIdx = query.toLowerCase().includes("where target = ?") ? 0 : -1;
                let filtered = rows;
                if (targetIdx >= 0) {
                  filtered = rows.filter((r) => r.target === params[targetIdx]);
                }
                if (/ORDER BY scanned_at DESC/i.test(query)) {
                  filtered = [...filtered].sort((a, b) => String(b.scanned_at).localeCompare(String(a.scanned_at)));
                }
                const limitMatch = query.match(/LIMIT\s+(\d+)/i);
                const limit = limitMatch ? Number(limitMatch[1]) : Number.MAX_SAFE_INTEGER;
                return { success: true, results: filtered.slice(0, limit) as T[] };
              }
              return { success: true, results: [] as T[] };
            },
            async first<T = Record<string, unknown>>() {
              if (/WHERE id = \?/i.test(query)) {
                const found = rows.find((r) => r.id === params[0]);
                return (found ?? null) as T | null;
              }
              return null;
            },
            async run() {
              if (/INSERT INTO scans/i.test(query)) {
                rows.push({
                  id: params[0],
                  target: params[1],
                  scanned_at: params[2],
                  grade: params[3],
                  score: params[4],
                  label: params[5],
                  grp: params[6],
                  cert_sig: params[7],
                  edge: params[8],
                  data: params[9],
                });
              } else if (/DELETE FROM scans/i.test(query)) {
                const limit = Number(params[0]);
                const keep = [...rows]
                  .sort((a, b) => String(b.scanned_at).localeCompare(String(a.scanned_at)))
                  .slice(0, limit)
                  .map((r) => r.id);
                const toDelete = rows.filter((r) => !keep.includes(r.id));
                for (const r of toDelete) {
                  const idx = rows.indexOf(r);
                  if (idx >= 0) rows.splice(idx, 1);
                }
              }
              return { success: true };
            },
          };
        },
      };
    },
  };
}

describe("FileHistory", () => {
  let dir: string;
  let store: FileHistory;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "pqc-history-"));
    process.env.SCAN_HISTORY_DIR = dir;
    store = new FileHistory();
  });

  it("saves and retrieves a scan", async () => {
    const entry = makeEntry("a1", "get.example.com:443");
    await store.save(entry);
    const got = await store.get("a1");
    expect(got?.target).toBe("get.example.com:443");
    expect(got?.data).toEqual({ ok: true });
  });

  it("lists scans for a target in reverse order", async () => {
    await store.save(makeEntry("a", "list.example.com:443", "2026-01-01T00:00:01.000Z"));
    await store.save(makeEntry("b", "other.com:443", "2026-01-01T00:00:02.000Z"));
    await store.save(makeEntry("c", "list.example.com:443", "2026-01-01T00:00:03.000Z"));
    const scans = await store.list("list.example.com:443");
    expect(scans.map((s) => s.id)).toEqual(["c", "a"]);
  });

  it("caps entries at 500 by keeping the most recent", async () => {
    for (let i = 0; i < 502; i++) {
      await store.save(
        makeEntry(
          String(i),
          "cap.example.com:443",
          `2026-01-01T00:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000Z`
        )
      );
    }
    const scans = await store.list();
    expect(scans.length).toBe(500);
    expect(scans[0].id).toBe("501");
  });
});

describe("D1History", () => {
  let store: D1History;

  beforeEach(() => {
    store = new D1History(createMockD1() as unknown as D1Database);
  });

  it("saves and retrieves a scan", async () => {
    const entry = makeEntry("a1", "get.example.com:443");
    await store.save(entry);
    const got = await store.get("a1");
    expect(got?.target).toBe("get.example.com:443");
    expect(got?.data).toEqual({ ok: true });
  });

  it("lists scans for a target in reverse order", async () => {
    await store.save(makeEntry("a", "list.example.com:443", "2026-01-01T00:00:01.000Z"));
    await store.save(makeEntry("b", "other.com:443", "2026-01-01T00:00:02.000Z"));
    await store.save(makeEntry("c", "list.example.com:443", "2026-01-01T00:00:03.000Z"));
    const scans = await store.list("list.example.com:443");
    expect(scans.map((s) => s.id)).toEqual(["c", "a"]);
  });

  it("caps entries at 500 by keeping the most recent", async () => {
    for (let i = 0; i < 502; i++) {
      await store.save(
        makeEntry(
          String(i),
          "cap.example.com:443",
          `2026-01-01T00:${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}.000Z`
        )
      );
    }
    const scans = await store.list();
    expect(scans.length).toBe(500);
    expect(scans[0].id).toBe("501");
  });
});
