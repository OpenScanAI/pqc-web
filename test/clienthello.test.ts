import { describe, it, expect } from "vitest";
import { buildClientHello, parseServerFlight, HRR_RANDOM, GROUP } from "@/lib/clienthello";
import { assess } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

describe("buildClientHello", () => {
  const h = buildClientHello({ host: "example.com", groups: [GROUP.X25519MLKEM768, GROUP.X25519], shares: [{ group: GROUP.X25519, size: 32 }] });
  it("has consistent record and handshake lengths", () => {
    expect(h[0]).toBe(0x16);
    expect(h.readUInt16BE(3)).toBe(h.length - 5);
    expect(h[5]).toBe(1);
    expect((h[6] << 16) | h.readUInt16BE(7)).toBe(h.length - 9);
  });
  it("offers the hybrid group but only an X25519 key share", () => {
    expect(h.includes(Buffer.from([0x00, 0x0a, 0x00, 0x06, 0x00, 0x04, 0x11, 0xec, 0x00, 0x1d]))).toBe(true);
    expect(h.includes(Buffer.from([0x00, 0x33, 0x00, 0x26, 0x00, 0x24, 0x00, 0x1d, 0x00, 0x20]))).toBe(true);
  });
  it("pads to the requested size", () => {
    const big = buildClientHello({ host: "example.com", groups: [GROUP.X25519], shares: [{ group: GROUP.X25519, size: 32 }], padTo: 1800 });
    expect(big.length).toBe(1800);
    expect(big.readUInt16BE(3)).toBe(1800 - 5);
  });
});

describe("parseServerFlight", () => {
  const hello = (random: Buffer) => Buffer.concat([Buffer.from([0x16, 3, 3, 0, 0x30, 2, 0, 0, 0x2c, 3, 3]), random, Buffer.alloc(8)]);
  it("tells HelloRetryRequest from ServerHello", () => {
    expect(parseServerFlight(hello(HRR_RANDOM))).toEqual({ kind: "hrr" });
    expect(parseServerFlight(hello(Buffer.alloc(32, 7)))).toEqual({ kind: "server-hello" });
  });
  it("reads alerts, and waits for more bytes", () => {
    expect(parseServerFlight(Buffer.from([0x15, 3, 3, 0, 2, 2, 40]))).toEqual({ kind: "alert", description: 40 });
    expect(parseServerFlight(Buffer.from([0x16, 3, 3]))).toBeUndefined();
    expect(parseServerFlight(Buffer.from([0x16, 3, 3, 0, 5, 2, 0, 0]))).toBeUndefined();
  });
});

const scan = (interop: ScanResult["interop"]): ScanResult => ({
  target: "x:443",
  versions: { "TLS 1.0": { status: "rejected" }, "TLS 1.1": { status: "rejected" }, "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted" } },
  handshake: { ok: true, group: "X25519" }, classicalOnly: { ok: true }, hybridOnly: { ok: false },
  certSig: "", issuer: "", validTo: "", edge: "unknown", source: "tls-probe", interop,
});

describe("interop findings", () => {
  it("maps each flag to a finding", () => {
    const a = assess(scan({ hrrRequired: false, hrrFailure: true, splitClientHelloFailure: true, unknownKeyshareFailure: true }));
    const up = a.upgrade.join(" ");
    expect(up).toMatch(/HelloRetryRequest/);
    expect(up).toMatch(/1500 bytes/);
    expect(up).toMatch(/unknown group/);
  });
  it("notes a needed HRR as information and a clean run as fine", () => {
    expect(assess(scan({ hrrRequired: true, hrrFailure: false, splitClientHelloFailure: false, unknownKeyshareFailure: false })).later.join(" ")).toMatch(/extra round trip/);
    expect(assess(scan({ hrrRequired: false, hrrFailure: false, splitClientHelloFailure: false, unknownKeyshareFailure: false })).fine.join(" ")).toMatch(/interoperability checks passed/);
  });
});
