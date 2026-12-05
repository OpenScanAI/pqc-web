import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "node:events";

const world = { groups: new Set<string>(), versions: new Set<string>(), error: undefined as string | undefined };

vi.mock("node:dns/promises", () => ({ default: { lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) } }));
vi.mock("node:https", () => ({
  default: {
    request: vi.fn(() => {
      const r = new EventEmitter() as EventEmitter & Record<string, unknown>;
      r.end = () => queueMicrotask(() => r.emit("error", new Error("x")));
      r.destroy = () => r;
      return r;
    }),
  },
}));
vi.mock("node:tls", () => ({
  default: {
    connect: vi.fn((opts: { minVersion?: string; maxVersion?: string; ecdhCurve?: string }, cb: () => void) => {
      const s = new EventEmitter() as EventEmitter & Record<string, unknown>;
      Object.assign(s, {
        setTimeout: () => s,
        destroy: () => s,
        end: () => s,
        getProtocol: () => opts.maxVersion ?? "TLSv1.3",
        getCipher: () => ({ name: "TLS_AES_128_GCM_SHA256" }),
        getEphemeralKeyInfo: () => ({}),
        getPeerCertificate: () => ({}),
      });
      queueMicrotask(() => {
        if (world.error) return s.emit("error", new Error(world.error));
        const v = opts.maxVersion;
        if (v && v !== "TLSv1.3" && !world.versions.has(v)) return s.emit("error", new Error("tlsv1 alert protocol version"));
        if (opts.ecdhCurve && !world.groups.has(opts.ecdhCurve)) return s.emit("error", new Error("handshake failure"));
        cb();
      });
      return s;
    }),
  },
}));

beforeEach(() => {
  world.error = undefined;
  world.groups = new Set(["X25519", "X25519MLKEM768"]);
  world.versions = new Set(["TLSv1.2", "TLSv1.3"]);
});

async function mcpRequest(body: unknown) {
  const { POST } = await import("@/app/mcp/route");
  const req = new Request("http://localhost/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(req);
}

describe("MCP endpoint", () => {
  it("responds to initialize", async () => {
    const res = await mcpRequest({ jsonrpc: "2.0", method: "initialize", id: 1 });
    const data = await res.json();
    expect(data.jsonrpc).toBe("2.0");
    expect(data.result.serverInfo.name).toBe("pqcscanx-mcp");
  });

  it("lists the four required tools", async () => {
    const res = await mcpRequest({ jsonrpc: "2.0", method: "tools/list", id: 2 });
    const data = await res.json();
    const names = data.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(expect.arrayContaining(["scan_host", "get_scan", "compare_scans", "explain_finding"]));
  });

  it("calls scan_host and returns a grade + findings", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "scan_host", arguments: { host: "example.com" } },
      id: 3,
    });
    const data = await res.json();
    expect(data.jsonrpc).toBe("2.0");
    expect(data.result.content).toHaveLength(1);
    const parsed = JSON.parse(data.result.content[0].text);
    expect(parsed.grade).toMatch(/^[ABC]$/);
    expect(Array.isArray(parsed.findings)).toBe(true);
    expect(parsed.id).toHaveLength(10);
  });

  it("explains a known finding rule", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "explain_finding", arguments: { ruleId: "PQA001" } },
      id: 4,
    });
    const data = await res.json();
    expect(data.result.content[0].text).toContain("TLS 1.0");
  });

  it("returns a validation error for an invalid host", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "scan_host", arguments: { host: "not a domain" } },
      id: 5,
    });
    const data = await res.json();
    expect(data.result.content[0].text).toContain("Validation error");
  });
});
