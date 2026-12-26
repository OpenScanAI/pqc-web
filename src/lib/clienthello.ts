// Raw TLS 1.3 ClientHello probes. Node's tls module cannot offer a group in
// supported_groups without a key share for it, so these tests write the
// handshake bytes themselves over a pinned TCP connection and read only the
// first server flight. No keys are derived and no handshake is completed.
import net from "node:net";
import crypto from "node:crypto";
import ipaddr from "./ip";
import type { Pinned } from "./scan";

export const GROUP = { X25519: 0x001d, X25519MLKEM768: 0x11ec, GREASE: 0x0a0a } as const;

/** RFC 8446 4.1.3: the fixed "random" that marks a HelloRetryRequest. */
export const HRR_RANDOM = Buffer.from("CF21AD74E59A6111BE1D8C021E65B891C2A211167ABB8C5E079E09E2C8A8339C", "hex");

const u16 = (n: number) => Buffer.from([n >> 8, n & 255]);
const u24 = (n: number) => Buffer.from([n >> 16, (n >> 8) & 255, n & 255]);
const ext = (type: number, body: Buffer) => Buffer.concat([u16(type), u16(body.length), body]);

export interface HelloOptions {
  host: string;
  /** supported_groups, in preference order. */
  groups: number[];
  /** Groups to send key shares for; the share bytes are random (never used). */
  shares: Array<{ group: number; size: number }>;
  /** Grow the record to at least this many bytes with a padding extension. */
  padTo?: number;
}

export function buildClientHello(o: HelloOptions): Buffer {
  const name = Buffer.from(o.host, "ascii");
  const sni = ext(0, Buffer.concat([u16(name.length + 3), Buffer.from([0]), u16(name.length), name]));
  const groups = ext(10, Buffer.concat([u16(o.groups.length * 2), ...o.groups.map(u16)]));
  const sigs = [0x0403, 0x0804, 0x0401, 0x0503, 0x0805, 0x0501, 0x0806, 0x0601, 0x0807];
  const sigalgs = ext(13, Buffer.concat([u16(sigs.length * 2), ...sigs.map(u16)]));
  const versions = ext(43, Buffer.from([2, 0x03, 0x04]));
  const shares = Buffer.concat(o.shares.map((s) => Buffer.concat([u16(s.group), u16(s.size), crypto.randomBytes(s.size)])));
  const keyShare = ext(51, Buffer.concat([u16(shares.length), shares]));

  const build = (extensions: Buffer[]) => {
    const exts = Buffer.concat(extensions);
    const body = Buffer.concat([
      Buffer.from([0x03, 0x03]), crypto.randomBytes(32),
      Buffer.from([32]), crypto.randomBytes(32),
      u16(6), Buffer.from([0x13, 0x01, 0x13, 0x02, 0x13, 0x03]),
      Buffer.from([1, 0]),
      u16(exts.length), exts,
    ]);
    const hs = Buffer.concat([Buffer.from([1]), u24(body.length), body]);
    return Buffer.concat([Buffer.from([0x16, 0x03, 0x01]), u16(hs.length), hs]);
  };

  const base = [sni, groups, sigalgs, versions, keyShare];
  let hello = build(base);
  if (o.padTo && hello.length < o.padTo) {
    const padLen = o.padTo - hello.length - 4;
    hello = build([...base, ext(21, Buffer.alloc(Math.max(0, padLen)))]);
  }
  return hello;
}

export type ServerFlight =
  | { kind: "hrr" }
  | { kind: "server-hello" }
  | { kind: "alert"; description: number }
  | { kind: "other" };

/** Classify the first bytes the server sent. Returns undefined while more bytes are needed. */
export function parseServerFlight(b: Buffer): ServerFlight | undefined {
  if (b.length < 6) return undefined;
  if (b[0] === 0x15) return b.length >= 7 ? { kind: "alert", description: b[6] } : undefined;
  if (b[0] === 0x16 && b[5] === 0x02) {
    if (b.length < 43) return undefined;
    return b.subarray(11, 43).equals(HRR_RANDOM) ? { kind: "hrr" } : { kind: "server-hello" };
  }
  return { kind: "other" };
}

export type ProbeOutcome = ServerFlight["kind"] | "closed" | "timeout" | "error";

/** Send `chunks` (with a short gap between them) and report the server's first flight. */
export function sendHello(pin: Pinned, port: number, chunks: Buffer[], timeoutMs = 6000): Promise<ProbeOutcome> {
  return new Promise((resolve) => {
    if (ipaddr.isPrivate(pin.addr)) return resolve("error");
    const sock = net.connect({ host: pin.addr, port });
    sock.setNoDelay(true);
    let buf = Buffer.alloc(0);
    let done = false;
    const finish = (o: ProbeOutcome) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve(o);
    };
    sock.setTimeout(timeoutMs, () => finish("timeout"));
    sock.on("error", () => finish("error"));
    sock.on("close", () => finish("closed"));
    sock.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      const f = parseServerFlight(buf);
      if (f) finish(f.kind);
    });
    sock.on("connect", async () => {
      for (let i = 0; i < chunks.length; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 60));
        if (done) return;
        sock.write(chunks[i]);
      }
    });
  });
}

export interface Interop {
  hrrRequired?: boolean;
  hrrFailure?: boolean;
  splitClientHelloFailure?: boolean;
  unknownKeyshareFailure?: boolean;
}

const ok = (o: ProbeOutcome) => o === "server-hello" || o === "hrr";

/** Run the four probes; undefined when even a plain ClientHello gets no ServerHello/HRR. */
export async function probeInterop(pin: Pinned, port: number): Promise<Interop | undefined> {
  const x = { group: GROUP.X25519, size: 32 };
  const plain = buildClientHello({ host: pin.host, groups: [GROUP.X25519], shares: [x] });
  const [base, hrr, large, unknown] = await Promise.all([
    sendHello(pin, port, [plain]),
    sendHello(pin, port, [buildClientHello({ host: pin.host, groups: [GROUP.X25519MLKEM768, GROUP.X25519], shares: [x] })]),
    (async () => {
      const big = buildClientHello({ host: pin.host, groups: [GROUP.X25519], shares: [x], padTo: 1800 });
      return sendHello(pin, port, [big.subarray(0, 600), big.subarray(600)]);
    })(),
    sendHello(pin, port, [
      buildClientHello({ host: pin.host, groups: [GROUP.GREASE, GROUP.X25519], shares: [{ group: GROUP.GREASE, size: 1 }, x] }),
    ]),
  ]);
  if (!ok(base)) return undefined; // not a TLS 1.3 server we can talk to this way
  return {
    hrrRequired: hrr === "hrr",
    hrrFailure: !ok(hrr),
    splitClientHelloFailure: !ok(large),
    unknownKeyshareFailure: !ok(unknown),
  };
}
