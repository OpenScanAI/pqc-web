import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "node:events";

// DNS rebinding: the first lookup answers with a public address, every later
// lookup answers with loopback. The scanner must only ever dial the first one.
const lookups: string[] = [];
vi.mock("node:dns/promises", () => ({
  default: {
    lookup: vi.fn(async () => {
      const addr = lookups.length === 0 ? "93.184.216.34" : "127.0.0.1";
      lookups.push(addr);
      return [{ address: addr, family: 4 }];
    }),
  },
}));

const dialed: Array<{ host?: string; servername?: string }> = [];
vi.mock("node:tls", () => ({
  default: {
    connect: vi.fn((opts: { host?: string; servername?: string }) => {
      dialed.push({ host: opts.host, servername: opts.servername });
      const s = new EventEmitter() as EventEmitter & Record<string, unknown>;
      s.setTimeout = () => s;
      s.destroy = () => s;
      queueMicrotask(() => s.emit("error", new Error("ECONNREFUSED")));
      return s;
    }),
  },
}));

const requested: Array<{ host?: string; servername?: string }> = [];
vi.mock("node:https", () => ({
  default: {
    request: vi.fn((opts: { host?: string; servername?: string }) => {
      requested.push({ host: opts.host, servername: opts.servername });
      const r = new EventEmitter() as EventEmitter & Record<string, unknown>;
      r.end = () => queueMicrotask(() => r.emit("error", new Error("ECONNREFUSED")));
      r.destroy = () => r;
      return r;
    }),
  },
}));

beforeEach(() => {
  lookups.length = 0;
  dialed.length = 0;
  requested.length = 0;
});

describe("scan() pins the checked address", () => {
  it("never dials an address from a second DNS answer", async () => {
    const { scan } = await import("@/lib/scan");
    const result = await scan("rebind.example.test");
    expect(result.versions["TLS 1.3"].status).toBe("unreachable");
    expect(lookups).toEqual(["93.184.216.34"]);
    expect(dialed.length).toBeGreaterThan(0);
    for (const d of [...dialed, ...requested]) {
      expect(d.host).toBe("93.184.216.34");
      expect(d.servername).toBe("rebind.example.test");
    }
  });

  it("refuses a host whose first answer is private, before any connection", async () => {
    lookups.push("primed"); // the next lookup returns 127.0.0.1
    const { scan, TargetRefusedError } = await import("@/lib/scan");
    await expect(scan("internal.example.test")).rejects.toBeInstanceOf(TargetRefusedError);
    expect(dialed).toEqual([]);
    expect(requested).toEqual([]);
  });
});
