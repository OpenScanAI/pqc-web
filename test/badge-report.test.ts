import { describe, it, expect, vi } from "vitest";

const scans = [
  { id: "r1", kind: "rpc", target: "rpc.example:443", grade: "C", scannedAt: "2026-01-03T00:00:00Z" },
  { id: "s1", target: "good.example:443", grade: "A", scannedAt: "2026-01-02T00:00:00Z" },
];
vi.mock("@/lib/history", () => ({
  listScans: async (t: string) => scans.filter((s) => s.target === t),
  getScan: async (id: string) => scans.find((s) => s.id === id),
}));

describe("badge", () => {
  const get = async (host: string) => {
    const { GET } = await import("@/app/badge/[host]/route");
    const res = await GET(new Request("http://t/"), { params: Promise.resolve({ host }) });
    return { res, body: await res.text() };
  };
  it("shows the latest grade with a one-hour cache", async () => {
    const { res, body } = await get("good.example.svg");
    expect(body).toContain("grade A");
    expect(res.headers.get("cache-control")).toContain("max-age=3600");
    expect(res.headers.get("content-type")).toContain("image/svg+xml");
  });
  it("says unscanned for unknown or invalid hosts, and ignores RPC scans", async () => {
    expect((await get("never.example.svg")).body).toContain("unscanned");
    expect((await get("<script>.svg")).body).toContain("unscanned");
    expect((await get("rpc.example.svg")).body).toContain("unscanned");
  });
});

describe("report page", () => {
  it("404s for an unknown id", async () => {
    const { default: Page } = await import("@/app/reports/[id]/page");
    await expect(Page({ params: Promise.resolve({ id: "nope" }) })).rejects.toThrow();
  }, 30_000);
  it("has metadata with the grade and host for a known id", async () => {
    const { generateMetadata } = await import("@/app/reports/[id]/page");
    const m = await generateMetadata({ params: Promise.resolve({ id: "s1" }) });
    expect(m.title).toContain("good.example:443: grade A");
  });
});
