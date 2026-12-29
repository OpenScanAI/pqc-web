import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "node:events";

const world = { groups: new Set<string>(), versions: new Set<string>(), error: undefined as string | undefined };

vi.mock("@/lib/client-key", () => ({
  clientKey: vi.fn(() => `test-client-${Date.now()}-${Math.random()}`),
}));

vi.mock("@/lib/qsafe-cache", () => ({
  getQsafeCached: vi.fn(async () => ({
    chains: [
      {
        id: "starknet",
        name: "StarkNet",
        symbol: "STRK",
        pair: "STRK / PQ",
        rank: 1,
        pqScore: 94,
        delta: 2.4,
        tier: "quantum-ready",
        signature: "STARK / hash-based",
        proofSystem: "STARKs (hash + FRI)",
        quantumRisk: "Low",
        age: "Live",
        color: "#ec796b",
        logo: "/logos/starknet.png",
        why: "Hash-based proofs.",
        roadmap: "Production STARKs.",
      },
      {
        id: "ethereum",
        name: "Ethereum",
        symbol: "ETH",
        pair: "ETH / PQ",
        rank: 9,
        pqScore: 41,
        delta: -3.1,
        tier: "at-risk",
        signature: "ECDSA secp256k1",
        proofSystem: "Gasper + zk stack",
        quantumRisk: "High",
        age: "Classical",
        color: "#627eea",
        logo: "/logos/ethereum.png",
        why: "Elliptic curves.",
        roadmap: "Account abstraction.",
      },
    ],
    fetchedAt: "2026-12-05T00:00:00.000Z",
  })),
}));

// The raw ClientHello probe opens real TCP sockets, which these TLS-level mocks do not cover.
vi.mock("@/lib/clienthello", async (orig) => ({ ...(await orig<object>()), probeInterop: async () => undefined }));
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

  it("lists the required tools including QSAFE tools", async () => {
    const res = await mcpRequest({ jsonrpc: "2.0", method: "tools/list", id: 2 });
    const data = await res.json();
    const names = data.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "scan_host",
        "get_scan",
        "compare_scans",
        "explain_finding",
        "get_qsafe_index",
        "get_chain_score",
      ])
    );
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

  it("calls get_qsafe_index and returns rankings", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "get_qsafe_index", arguments: {} },
      id: 6,
    });
    const data = await res.json();
    const parsed = JSON.parse(data.result.content[0].text);
    expect(parsed.count).toBe(2);
    expect(parsed.chains[0].name).toBe("StarkNet");
  });

  it("filters get_qsafe_index by tier", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "get_qsafe_index", arguments: { tier: "quantum-ready" } },
      id: 7,
    });
    const data = await res.json();
    const parsed = JSON.parse(data.result.content[0].text);
    expect(parsed.count).toBe(1);
    expect(parsed.chains[0].tier).toBe("quantum-ready");
  });

  it("calls get_chain_score and returns a single chain", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "get_chain_score", arguments: { chain: "ethereum" } },
      id: 8,
    });
    const data = await res.json();
    const parsed = JSON.parse(data.result.content[0].text);
    expect(parsed.name).toBe("Ethereum");
    expect(parsed.pqScore).toBe(41);
  });

  it("returns an error for an unknown chain", async () => {
    const res = await mcpRequest({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "get_chain_score", arguments: { chain: "notachain" } },
      id: 9,
    });
    const data = await res.json();
    expect(data.result.content[0].text).toContain("not found");
  });
});
