// Scan history storage. File-based JSON store for local development;
// swap the implementation for Cloudflare D1/KV in production.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface StoredScan {
  id: string;
  /** "rpc" for blockchain RPC endpoint scans; undefined = domain TLS scan. */
  kind?: "rpc";
  target: string;
  scannedAt: string;
  grade: string;
  score: number;
  label: string;
  group?: string;
  certSig?: string;
  edge?: string;
  data: unknown;
}

const STORE_DIR = process.env.SCAN_HISTORY_DIR || path.join(process.cwd(), ".scan-history");
const STORE_FILE = path.join(STORE_DIR, "scans.json");
const MAX_ENTRIES = 500;

async function readAll(): Promise<StoredScan[]> {
  try {
    const raw = await fs.readFile(STORE_FILE, "utf8");
    return JSON.parse(raw) as StoredScan[];
  } catch {
    return [];
  }
}

async function writeAll(scans: StoredScan[]): Promise<void> {
  await fs.mkdir(STORE_DIR, { recursive: true });
  await fs.writeFile(STORE_FILE, JSON.stringify(scans, null, 2), "utf8");
}

// Minimal slice of the Cloudflare D1 API this module uses.
export interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T>(): Promise<{ results: T[] }>;
      first<T>(): Promise<T | null>;
    };
  };
}

interface Row {
  id: string; kind: string | null; target: string; scanned_at: string; grade: string; score: number;
  label: string; grp: string | null; cert_sig: string | null; edge: string | null; data: string;
}

const fromRow = (r: Row): StoredScan => ({
  id: r.id,
  kind: r.kind === "rpc" ? "rpc" : undefined,
  target: r.target,
  scannedAt: r.scanned_at,
  grade: r.grade,
  score: r.score,
  label: r.label,
  group: r.grp ?? undefined,
  certSig: r.cert_sig ?? undefined,
  edge: r.edge ?? undefined,
  data: JSON.parse(r.data),
});

/** History backed by a D1 database (migrations/0001_scans.sql). */
export function d1Store(db: D1Like) {
  return {
    async save(e: StoredScan): Promise<void> {
      await db
        .prepare(
          "INSERT INTO scans (id, kind, target, scanned_at, grade, score, label, grp, cert_sig, edge, data) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
        )
        .bind(e.id, e.kind ?? null, e.target, e.scannedAt, e.grade, e.score, e.label, e.group ?? null, e.certSig ?? null, e.edge ?? null, JSON.stringify(e.data))
        .run();
      await db
        .prepare("DELETE FROM scans WHERE id NOT IN (SELECT id FROM scans ORDER BY scanned_at DESC LIMIT ?)")
        .bind(MAX_ENTRIES)
        .run();
    },
    async list(target?: string): Promise<StoredScan[]> {
      const q = target
        ? db.prepare("SELECT * FROM scans WHERE target = ? ORDER BY scanned_at DESC LIMIT ?").bind(target, MAX_ENTRIES)
        : db.prepare("SELECT * FROM scans ORDER BY scanned_at DESC LIMIT ?").bind(MAX_ENTRIES);
      return (await q.all<Row>()).results.map(fromRow);
    },
    async get(id: string): Promise<StoredScan | undefined> {
      const r = await db.prepare("SELECT * FROM scans WHERE id = ?").bind(id).first<Row>();
      return r ? fromRow(r) : undefined;
    },
  };
}

/** The D1 binding `DB` on Workers, when configured; the file store is used otherwise. */
async function d1(): Promise<D1Like | undefined> {
  const onWorkers = typeof navigator !== "undefined" && (navigator as { userAgent?: string }).userAgent === "Cloudflare-Workers";
  if (!onWorkers) return undefined;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return (getCloudflareContext().env as { DB?: D1Like }).DB;
  } catch {
    return undefined;
  }
}

export async function saveScan(entry: StoredScan): Promise<void> {
  const db = await d1();
  if (db) return d1Store(db).save(entry);
  const scans = await readAll();
  scans.unshift(entry);
  await writeAll(scans.slice(0, MAX_ENTRIES));
}

export async function listScans(target?: string): Promise<StoredScan[]> {
  const db = await d1();
  if (db) return d1Store(db).list(target);
  const scans = await readAll();
  return target ? scans.filter((s) => s.target === target) : scans;
}

export async function getScan(id: string): Promise<StoredScan | undefined> {
  const db = await d1();
  if (db) return d1Store(db).get(id);
  const scans = await readAll();
  return scans.find((s) => s.id === id);
}
