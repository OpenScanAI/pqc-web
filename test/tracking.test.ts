import { describe, expect, it } from "vitest";
import { closeFixed, isOverdue, type TrackedItem } from "@/lib/tracking";

const item = (over: Partial<TrackedItem>): TrackedItem => ({
  id: "1", target: "a.com", findingCode: "LEGACY_TLS10", owner: "ops", due: "2026-01-10",
  status: "open", createdAt: "2026-01-01", ...over,
});

describe("tracking", () => {
  it("closes only open items of the scanned target whose code is gone", () => {
    const items = [item({ id: "1" }), item({ id: "2", findingCode: "TLS13_MISSING" }), item({ id: "3", target: "b.com" })];
    const closed = closeFixed(items, "a.com", ["TLS13_MISSING"], "scan9");
    expect(closed.map((i) => i.id)).toEqual(["1"]);
    expect(items[0]).toMatchObject({ status: "closed", closedScanId: "scan9" });
    expect(items[1].status).toBe("open");
    expect(items[2].status).toBe("open");
  });
  it("flags overdue open items only", () => {
    expect(isOverdue(item({}), "2026-02-01")).toBe(true);
    expect(isOverdue(item({}), "2026-01-10")).toBe(false);
    expect(isOverdue(item({ status: "closed" }), "2026-02-01")).toBe(false);
  });
});
