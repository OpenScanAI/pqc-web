// Scan history storage. File-based JSON store for local development;
// swap the implementation for Cloudflare D1/KV in production.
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

export async function saveScan(entry: StoredScan): Promise<void> {
  const scans = await readAll();
  scans.unshift(entry);
  await writeAll(scans.slice(0, MAX_ENTRIES));
}

export async function listScans(target?: string): Promise<StoredScan[]> {
  const scans = await readAll();
  return target ? scans.filter((s) => s.target === target) : scans;
}

export async function getScan(id: string): Promise<StoredScan | undefined> {
  const scans = await readAll();
  return scans.find((s) => s.id === id);
}

export async function previousScan(
  target: string,
  beforeId: string
): Promise<StoredScan | undefined> {
  const scans = await listScans(target);
  const idx = scans.findIndex((s) => s.id === beforeId);
  return idx >= 0 && idx + 1 < scans.length ? scans[idx + 1] : undefined;
}
