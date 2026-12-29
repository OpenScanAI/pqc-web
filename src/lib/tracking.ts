// Tracked remediation items: a finding with an owner and a due date. An item
// closes only when a later scan of the same target no longer reports its code.
// File store like batch.ts; there are no accounts yet, so items are not scoped to a team.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface TrackedItem {
  id: string;
  target: string;
  findingCode: string;
  owner: string;
  due: string; // YYYY-MM-DD
  status: "open" | "closed";
  createdAt: string;
  closedScanId?: string;
}

const FILE = path.join(process.env.SCAN_HISTORY_DIR || path.join(process.cwd(), ".scan-history"), "remediations.json");
const MAX_ITEMS = 1000;

async function readAll(): Promise<TrackedItem[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as TrackedItem[];
  } catch {
    return [];
  }
}

async function writeAll(items: TrackedItem[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(items.slice(0, MAX_ITEMS), null, 2), "utf8");
}

export async function trackItem(i: Pick<TrackedItem, "target" | "findingCode" | "owner" | "due">): Promise<TrackedItem> {
  const items = await readAll();
  const dup = items.find((x) => x.status === "open" && x.target === i.target && x.findingCode === i.findingCode);
  if (dup) return dup;
  const item: TrackedItem = { ...i, id: crypto.randomUUID().slice(0, 10), status: "open", createdAt: new Date().toISOString() };
  await writeAll([item, ...items]);
  return item;
}

/** Pure: close open items of `target` whose code is no longer in `activeCodes`. Returns the closed items. */
export function closeFixed(items: TrackedItem[], target: string, activeCodes: string[], scanId: string): TrackedItem[] {
  const closed: TrackedItem[] = [];
  for (const it of items) {
    if (it.status === "open" && it.target === target && !activeCodes.includes(it.findingCode)) {
      it.status = "closed";
      it.closedScanId = scanId;
      closed.push(it);
    }
  }
  return closed;
}

/** Call after a successful scan of `target`. */
export async function closeFixedForScan(target: string, activeCodes: string[], scanId: string): Promise<void> {
  const items = await readAll();
  if (closeFixed(items, target, activeCodes, scanId).length > 0) await writeAll(items);
}

export const isOverdue = (i: TrackedItem, today = new Date().toISOString().slice(0, 10)) =>
  i.status === "open" && i.due < today;

export async function listItems(target?: string): Promise<(TrackedItem & { overdue: boolean })[]> {
  const items = (await readAll()).filter((i) => !target || i.target === target);
  return items
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((i) => ({ ...i, overdue: isOverdue(i) }));
}
