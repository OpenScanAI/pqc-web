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
});
