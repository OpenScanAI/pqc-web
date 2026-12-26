import { describe, it, expect } from "vitest";
import { batchToCsv, batchProgress, type Batch } from "@/lib/batch";

function makeBatch(): Batch {
  return {
    id: "abc123",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:01.000Z",
    hosts: [
      { domain: "example.com", status: "done", result: { grade: "A", score: 100, summary: "PQC Ready" } },
      { domain: "bad.example.com", status: "failed", result: { error: "timeout" } },
      { domain: "pending.example.com", status: "queued" },
    ],
  };
}

describe("batch helpers", () => {
  it("computes progress", () => {
    const p = batchProgress(makeBatch());
    expect(p).toEqual({ total: 3, done: 1, failed: 1 });
  });

  it("renders CSV with escaped quotes", () => {
    const batch = makeBatch();
    batch.hosts[0].result!.summary = 'Ready "now"';
    const csv = batchToCsv(batch);
    expect(csv).toContain("domain,status,grade,score,summary_or_error");
    expect(csv).toContain('"example.com","done","A","100","Ready ""now"""');
    expect(csv).toContain('"bad.example.com","failed","","","timeout"');
  });
});
