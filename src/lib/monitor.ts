import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export interface Monitor {
  id: string;
  target: string;
  email?: string;
  webhookUrl?: string;
  createdAt: string;
  lastGrade?: string;
  lastScore?: number;
  lastGroup?: string;
  active: boolean;
}

export interface Alert {
  monitorId: string;
  target: string;
  previousGrade: string;
  currentGrade: string;
  previousScore?: number;
  currentScore?: number;
  reason: string;
  sentAt: string;
}

const STORE_DIR = process.env.SCAN_HISTORY_DIR || path.join(process.cwd(), ".scan-history");
const MONITOR_FILE = path.join(STORE_DIR, "monitors.json");
const MAX_MONITORS = 200;

async function readAll(): Promise<Monitor[]> {
  try {
    const raw = await fs.readFile(MONITOR_FILE, "utf8");
    return JSON.parse(raw) as Monitor[];
  } catch {
    return [];
  }
}

async function writeAll(monitors: Monitor[]): Promise<void> {
  await fs.mkdir(STORE_DIR, { recursive: true });
  await fs.writeFile(MONITOR_FILE, JSON.stringify(monitors, null, 2), "utf8");
}

export async function listMonitors(): Promise<Monitor[]> {
  return readAll();
}

export async function getMonitor(id: string): Promise<Monitor | undefined> {
  const monitors = await readAll();
  return monitors.find((m) => m.id === id);
}

export async function createMonitor(input: Omit<Monitor, "id" | "createdAt" | "active">): Promise<Monitor> {
  const monitor: Monitor = {
    ...input,
    id: crypto.randomUUID().slice(0, 10),
    createdAt: new Date().toISOString(),
    active: true,
  };
  const monitors = await readAll();
  monitors.unshift(monitor);
  await writeAll(monitors.slice(0, MAX_MONITORS));
  return monitor;
}

export async function deactivateMonitor(id: string): Promise<Monitor | undefined> {
  const monitors = await readAll();
  const monitor = monitors.find((m) => m.id === id);
  if (!monitor) return undefined;
  monitor.active = false;
  await writeAll(monitors);
  return monitor;
}

export async function updateMonitorResult(
  id: string,
  grade: string,
  score: number,
  group?: string
): Promise<Monitor | undefined> {
  const monitors = await readAll();
  const monitor = monitors.find((m) => m.id === id);
  if (!monitor) return undefined;
  monitor.lastGrade = grade;
  monitor.lastScore = score;
  monitor.lastGroup = group;
  await writeAll(monitors);
  return monitor;
}

export function detectChange(
  monitor: Monitor,
  grade: string,
  score: number,
  group?: string
): { changed: false } | { changed: true; reason: string } {
  if (!monitor.lastGrade) {
    return { changed: true, reason: "first measurement" };
  }
  if (monitor.lastGroup && isPq(monitor.lastGroup) && !isPq(group)) {
    return { changed: true, reason: "post-quantum key exchange disappeared" };
  }
  if (grade !== monitor.lastGrade) {
    return { changed: true, reason: `grade changed from ${monitor.lastGrade} to ${grade}` };
  }
  if (monitor.lastScore !== undefined && score < monitor.lastScore) {
    return { changed: true, reason: `score dropped from ${monitor.lastScore} to ${score}` };
  }
  return { changed: false };
}

function isPq(group?: string): boolean {
  if (!group) return false;
  const g = group.toUpperCase();
  return g.includes("MLKEM") || g.includes("KYBER");
}

export function signWebhookPayload(payload: object, secret: string): string {
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(JSON.stringify(payload));
  return hmac.digest("hex");
}

export async function sendWebhook(
  url: string,
  payload: object,
  secret?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secret) {
      headers["X-PQCScanX-Signature"] = signWebhookPayload(payload, secret);
    }
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
