import { describe, it, expect, vi } from "vitest";
import { EventEmitter } from "node:events";

// Regression: certificate chains end in a self-signed ROOT whose
// issuerCertificate is itself. The chain walk must terminate on that
// self-reference; it used to loop forever and pin the server's one CPU.
function fakeChainSocket() {
  const raw = Buffer.from("not-a-real-cert");
  const root: Record<string, unknown> = { raw, valid_from: "", valid_to: "", issuer: { O: "Root" } };
  root.issuerCertificate = root; // self-signed root
  const intermediate: Record<string, unknown> = {
    raw,
    valid_from: "",
    valid_to: "",
    issuer: { O: "Intermediate" },
    issuerCertificate: root,
  };
  const leaf = {
    raw,
    valid_from: "Jan 1 00:00:00 2026 GMT",
    valid_to: "Jan 1 00:00:00 2027 GMT",
    issuer: { O: "Intermediate" },
    issuerCertificate: intermediate,
  };
  const s = new EventEmitter() as EventEmitter & Record<string, unknown>;
  s.setTimeout = () => s;
  s.destroy = () => s;
  s.end = () => s;
  s.getPeerCertificate = () => leaf;
  return s;
}

vi.mock("node:tls", () => ({
  default: {
    connect: vi.fn((_opts: unknown, onConnect?: () => void) => {
      const s = fakeChainSocket();
      queueMicrotask(() => onConnect?.());
      return s;
    }),
  },
}));

describe("analyzeCert chain walk", () => {
  it("terminates on a self-signed root and counts the chain", async () => {
    const { analyzeCert } = await import("@/lib/cert");
    const result = await analyzeCert({ host: "rpc.example", addr: "93.184.216.34" }, 443);
    expect(result).not.toBeNull();
    expect(result?.chainLength).toBe(3);
  });
});
