// One test per bug fixed in this repository's history (git log), so none can
// come back unnoticed. SSRF and rate-limit regressions live in ip.test.ts,
// client-key.test.ts and scan-pinning.test.ts; grading ones in
// assess.invariants.test.ts (I5, I7).
import { describe, it, expect, vi, beforeEach } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { EventEmitter } from "node:events";
import nextConfig from "../next.config";
import { severityOf } from "@/lib/severity";

describe("5e99d0d: Next 16.5.0 + @opennextjs/cloudflare 1.20.x made every route 500", () => {
  it("keeps next off 16.5.x while the adapter is 1.20.x (opennextjs-cloudflare#1530)", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const next = (pkg.dependencies.next as string).replace(/^[\^~]/, "");
    const adapter = (pkg.devDependencies["@opennextjs/cloudflare"] as string).replace(/^[\^~]/, "");
    if (adapter.startsWith("1.20.")) expect(next.startsWith("16.5.")).toBe(false);
  });
});

describe("bdfe99a: cacheComponents / partialPrefetching are unsupported on Workers", () => {
  it("next.config does not enable them", () => {
    const cfg = nextConfig as Record<string, unknown> & { experimental?: Record<string, unknown> };
    for (const flag of ["cacheComponents", "partialPrefetching"]) {
      expect(cfg[flag]).toBeFalsy();
      expect(cfg.experimental?.[flag]).toBeFalsy();
    }
  });
});

describe("45aac8f: TLS 1.0/1.1 rejection was coloured as a failure", () => {
  it("legacy versions are good when rejected, modern versions good when accepted", () => {
    fc.assert(
      fc.property(fc.constantFrom("TLS 1.0", "TLS 1.1", "TLS 1.2", "TLS 1.3"), fc.constantFrom("accepted", "rejected"), (label, status) => {
        const legacy = label === "TLS 1.0" || label === "TLS 1.1";
        const want = (status === "rejected") === legacy ? "good" : "bad";
        return severityOf(label, status) === want;
      })
    );
  });
  it("statuses without a verdict are never green or red", () => {
    fc.assert(fc.property(fc.string(), fc.constantFrom("unreachable", "unclear", "unmeasured"), (l, s) => !["good", "bad"].includes(severityOf(l, s))));
  });
});

// Probe-level regressions need a fake TLS stack: each connect() succeeds or
// fails according to the forced group / version it was asked for.
type Behaviour = { error?: string; groups: Set<string>; versions: Set<string> };
const world: Behaviour = { groups: new Set(), versions: new Set() };
// The raw ClientHello probe opens real TCP sockets, which these TLS-level mocks do not cover.
vi.mock("@/lib/clienthello", async (orig) => ({ ...(await orig<object>()), probeInterop: async () => undefined }));
vi.mock("node:dns/promises", () => ({ default: { lookup: vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]) } }));
vi.mock("node:https", () => ({
  default: { request: vi.fn(() => { const r = new EventEmitter() as EventEmitter & Record<string, unknown>; r.end = () => queueMicrotask(() => r.emit("error", new Error("x"))); r.destroy = () => r; return r; }) },
}));
vi.mock("node:tls", () => ({
  default: {
    connect: vi.fn((opts: { minVersion?: string; maxVersion?: string; ecdhCurve?: string }, cb: () => void) => {
      const s = new EventEmitter() as EventEmitter & Record<string, unknown>;
      Object.assign(s, {
        setTimeout: () => s, destroy: () => s, end: () => s,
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
  world.groups = new Set();
  world.versions = new Set();
});

describe("45aac8f: on a runtime where TLS probing cannot work, scans graded every host C", () => {
  it("throws ScannerUnavailableError instead of returning a grade", async () => {
    const { scan, ScannerUnavailableError } = await import("@/lib/scan");
    world.error = "The options.rejectUnauthorized option is not implemented";
    await expect(scan("cloudflare.com")).rejects.toBeInstanceOf(ScannerUnavailableError);
  });
});

describe("9576972: the default group must be inferred from the forced-group probes", () => {
  it("for every combination of supported groups", async () => {
    const { scan } = await import("@/lib/scan");
    for (const hybrid of [false, true]) for (const classical of [false, true]) {
      world.groups = new Set([...(hybrid ? ["X25519MLKEM768"] : []), ...(classical ? ["X25519"] : [])]);
      const r = await scan("example.com");
      const want = hybrid ? "X25519MLKEM768" : classical ? "X25519" : undefined;
      expect({ hybrid, classical, group: r.handshake.group }).toEqual({ hybrid, classical, group: want });
    }
  });
});
