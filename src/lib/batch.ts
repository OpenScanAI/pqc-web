import { promises as fs } from "node:fs";
import path from "node:path";

export interface BatchHost {
  domain: string;
  status: "queued" | "scanning" | "done" | "failed";
  result?: {
    target?: string;
    grade?: string;
    score?: number;
    summary?: string;
    error?: string;
  };
}

export interface Batch {
  id: string;
  createdAt: string;
  updatedAt: string;
  hosts: BatchHost[];
}

const STORE_DIR = process.env.SCAN_HISTORY_DIR || path.join(process.cwd(), ".scan-history");
const BATCH_FILE = path.join(STORE_DIR, "batches.json");
const MAX_BATCHES = 100;

async function readAll(): Promise<Batch[]> {
  try {
    const raw = await fs.readFile(BATCH_FILE, "utf8");
    return JSON.parse(raw) as Batch[];
  } catch {
    return [];
  }
}

async function writeAll(batches: Batch[]): Promise<void> {
  await fs.mkdir(STORE_DIR, { recursive: true });
  await fs.writeFile(BATCH_FILE, JSON.stringify(batches, null, 2), "utf8");
}

export async function createBatch(id: string, domains: string[]): Promise<Batch> {
  const now = new Date().toISOString();
  const batch: Batch = {
    id,
    createdAt: now,
    updatedAt: now,
    hosts: domains.map((domain) => ({ domain, status: "queued" })),
  };
  const batches = await readAll();
  batches.unshift(batch);
  await writeAll(batches.slice(0, MAX_BATCHES));
  return batch;
}

export async function getBatch(id: string): Promise<Batch | undefined> {
  const batches = await readAll();
  return batches.find((b) => b.id === id);
}

export async function updateBatchHost(
  id: string,
  domain: string,
  update: Partial<BatchHost>
): Promise<void> {
  const batches = await readAll();
  const batch = batches.find((b) => b.id === id);
  if (!batch) return;
  const host = batch.hosts.find((h) => h.domain === domain);
  if (!host) return;
  Object.assign(host, update);
  batch.updatedAt = new Date().toISOString();
  await writeAll(batches);
}

export function batchProgress(batch: Batch): { total: number; done: number; failed: number } {
  const done = batch.hosts.filter((h) => h.status === "done").length;
  const failed = batch.hosts.filter((h) => h.status === "failed").length;
  return { total: batch.hosts.length, done, failed };
}

export function batchToCsv(batch: Batch): string {
  const lines = ["domain,status,grade,score,summary_or_error"];
  for (const h of batch.hosts) {
    const grade = h.result?.grade ?? "";
    const score = h.result?.score ?? "";
    const summary = h.result?.summary ?? h.result?.error ?? "";
    lines.push(`"${h.domain}","${h.status}","${grade}","${score}","${summary.replace(/"/g, '""')}"`);
  }
  return lines.join("\n");
}
