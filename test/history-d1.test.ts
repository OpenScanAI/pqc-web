import { describe, it, expect } from "vitest";
// @ts-expect-error node:sqlite has no types in this @types/node version
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { d1Store, type D1Like, type StoredScan } from "@/lib/history";

// D1 is SQLite; run the real migration and queries against node:sqlite.
function fakeD1(): D1Like {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001_scans.sql", "utf8"));
  return {
    prepare: (sql) => ({
      bind: (...v) => ({
        run: async () => db.prepare(sql).run(...(v as never[])),
        all: async <T,>() => ({ results: db.prepare(sql).all(...(v as never[])) as T[] }),
        first: async <T,>() => (db.prepare(sql).get(...(v as never[])) as T | undefined) ?? null,
      }),
    }),
  };
}

const scan = (id: string, target: string, at: string): StoredScan => ({
  id, target, scannedAt: at, grade: "B", score: 60, label: "Partially Ready", group: "X25519", data: { id },
});

describe("D1 history store", () => {
  it("saves, lists newest first per target, and gets by id", async () => {
    const s = d1Store(fakeD1());
    await s.save(scan("a", "x:443", "2026-01-01T00:00:00Z"));
    await s.save(scan("b", "x:443", "2026-01-02T00:00:00Z"));
    await s.save({ ...scan("c", "y:443", "2026-01-03T00:00:00Z"), kind: "rpc" });
    expect((await s.list("x:443")).map((r) => r.id)).toEqual(["b", "a"]);
    expect((await s.list()).length).toBe(3);
    expect((await s.get("c"))?.kind).toBe("rpc");
    expect((await s.get("a"))?.data).toEqual({ id: "a" });
    expect(await s.get("nope")).toBeUndefined();
  });
  it("keeps only the newest 500 entries", async () => {
    const s = d1Store(fakeD1());
    for (let i = 0; i < 503; i++) await s.save(scan(`id${i}`, "t:443", new Date(2026, 0, 1, 0, 0, i).toISOString()));
    const all = await s.list();
    expect(all.length).toBe(500);
    expect(await s.get("id0")).toBeUndefined();
    expect(await s.get("id502")).toBeDefined();
  });
});
