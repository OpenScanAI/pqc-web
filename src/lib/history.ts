// Scan history storage. File-based JSON store for local development;
// Cloudflare D1 store for the Workers deployment.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface StoredScan {
  id: string;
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

export interface HistoryStore {
  save(entry: StoredScan): Promise<void>;
  list(target?: string): Promise<StoredScan[]>;
  get(id: string): Promise<StoredScan | undefined>;
}

const MAX_ENTRIES = 500;

// ---------- File-based store (next dev / Node runtime) ----------

const STORE_DIR = process.env.SCAN_HISTORY_DIR || path.join(process.cwd(), ".scan-history");
const STORE_FILE = path.join(STORE_DIR, "scans.json");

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

export class FileHistory implements HistoryStore {
  async save(entry: StoredScan): Promise<void> {
    const scans = await readAll();
    scans.unshift(entry);
    await writeAll(scans.slice(0, MAX_ENTRIES));
  }

  async list(target?: string): Promise<StoredScan[]> {
    const scans = await readAll();
    return target ? scans.filter((s) => s.target === target) : scans;
  }

  async get(id: string): Promise<StoredScan | undefined> {
    const scans = await readAll();
    return scans.find((s) => s.id === id);
  }
}

// ---------- D1 store (Cloudflare Workers) ----------

interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  error?: string;
}

export interface D1Database {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = unknown>(): Promise<D1Result<T>>;
      first<T = unknown>(): Promise<T | null>;
      run(): Promise<D1Result>;
    };
  };
}

export class D1History implements HistoryStore {
  constructor(private db: D1Database) {}

  async save(entry: StoredScan): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO scans (id, target, scanned_at, grade, score, label, grp, cert_sig, edge, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        entry.id,
        entry.target,
        entry.scannedAt,
        entry.grade,
        entry.score,
        entry.label,
        entry.group ?? null,
        entry.certSig ?? null,
        entry.edge ?? null,
        JSON.stringify(entry.data)
      )
      .run();

    // Keep only the most recent MAX_ENTRIES rows.
    await this.db
      .prepare(
        `DELETE FROM scans WHERE id NOT IN (
           SELECT id FROM scans ORDER BY scanned_at DESC LIMIT ?
         )`
      )
      .bind(MAX_ENTRIES)
      .run();
  }

  async list(target?: string): Promise<StoredScan[]> {
    if (target) {
      const res = await this.db
        .prepare("SELECT * FROM scans WHERE target = ? ORDER BY scanned_at DESC LIMIT 50")
        .bind(target)
        .all<Record<string, unknown>>();
      return (res.results ?? []).map((row) => this.toStoredScan(row));
    }
    const res = await this.db
      .prepare("SELECT * FROM scans ORDER BY scanned_at DESC")
      .bind()
      .all<Record<string, unknown>>();
    return (res.results ?? []).map((row) => this.toStoredScan(row));
  }

  async get(id: string): Promise<StoredScan | undefined> {
    const row = await this.db.prepare("SELECT * FROM scans WHERE id = ?").bind(id).first<Record<string, unknown>>();
    return row ? this.toStoredScan(row) : undefined;
  }

  private toStoredScan(row: Record<string, unknown>): StoredScan {
    return {
      id: String(row.id),
      target: String(row.target),
      scannedAt: String(row.scanned_at),
      grade: String(row.grade),
      score: Number(row.score),
      label: String(row.label),
      group: row.grp ? String(row.grp) : undefined,
      certSig: row.cert_sig ? String(row.cert_sig) : undefined,
      edge: row.edge ? String(row.edge) : undefined,
      data: JSON.parse(String(row.data ?? "null")),
    };
  }
}

// ---------- Runtime selection ----------

export async function createHistoryStore(): Promise<HistoryStore> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { DB?: D1Database };
    if (env.DB) return new D1History(env.DB);
  } catch {
    // Not running on Workers or no D1 binding configured.
  }
  return new FileHistory();
}
