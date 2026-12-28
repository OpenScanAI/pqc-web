import { describe, it, expect } from "vitest";
import { buildPdf, type ReportData } from "@/lib/pdf-report";

describe("buildPdf for an RPC report", () => {
  it("renders RPC evidence and limitations without throwing", async () => {
    const data = {
      id: "abc", target: "rpc.example:443", scannedAt: "2026-01-01T00:00:00Z",
      versions: { "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" } },
      handshake: { ok: true, group: "X25519" }, classicalOnly: { ok: true }, hybridOnly: { ok: false },
      certSig: "ecdsa-with-SHA256", issuer: "CA", validTo: "", edge: "unknown",
      assessment: {
        grade: "B", score: 60, label: "Partially Ready", summary: "s",
        drop: [], upgrade: ["Enable hybrid."], later: [], fine: [],
        evidenceLines: ["Endpoint identifies as XDC Network."], limitations: ["Chain-layer cryptography is not covered."],
      },
    } as unknown as ReportData;
    const blob = buildPdf(data);
    expect(blob.size).toBeGreaterThan(1000);
    const text = Buffer.from(await blob.arrayBuffer()).toString("latin1");
    expect(text.startsWith("%PDF")).toBe(true);
  });

  const rpcData = (over: Record<string, unknown> = {}) => ({
    id: "abc", target: "node.example:8443#55dc1661", scannedAt: "2026-01-01T00:00:00Z", rpc: true,
    assessment: {
      grade: "B", score: 89, label: "Partially Ready", summary: "s", drop: [], upgrade: [], later: [], fine: [],
    }, ...over,
  }) as unknown as ReportData;
  const pdfText = async (d: ReportData) => Buffer.from(await buildPdf(d).arrayBuffer()).toString("latin1");

  it("does not show the internal path-hash suffix in the title", async () => {
    const t = await pdfText(rpcData());
    expect(t).toContain("node.example:8443");
    expect(t).not.toContain("#55dc1661");
  });

  it("uses RPC wording and explains the chain-layer cap on RPC reports only", async () => {
    const rpc = await pdfText(rpcData());
    expect(rpc).not.toContain("public HTTPS handshake only");
    expect(rpc).toContain("held at B");
    const tls = await pdfText(rpcData({ rpc: false }));
    expect(tls).toContain("public HTTPS handshake only");
    expect(tls).not.toContain("held at B");
  });
});
