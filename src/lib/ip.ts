// Private/reserved IP detection for the SSRF guard.
//
// Every address the scanner may connect to passes through isPrivate(). It
// must return true for anything that is not a globally routable unicast
// address, including IPv6 forms that embed an IPv4 address (IPv4-mapped,
// IPv4-compatible, NAT64, 6to4), because those reach the embedded IPv4 host.
import net from "node:net";

// [base, prefix length]
const BLOCKED_V4: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.88.99.0", 24], // 6to4 relay anycast
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
];

// [base, prefix length]
const BLOCKED_V6: Array<[string, number]> = [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["100::", 64], // discard-only
  ["2001::", 23], // IETF protocol assignments (Teredo, benchmarking, ORCHID)
  ["2001:db8::", 32], // documentation
  ["3fff::", 20], // documentation
  ["5f00::", 16], // SRv6 SIDs
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated)
  ["ff00::", 8], // multicast
];

function v4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, octet) => acc * 256 + parseInt(octet, 10), 0);
}

function inV4(value: number, base: string, bits: number): boolean {
  const size = 2 ** (32 - bits);
  const start = Math.floor(v4ToInt(base) / size) * size;
  return value >= start && value < start + size;
}

function isBlockedV4(value: number): boolean {
  return BLOCKED_V4.some(([base, bits]) => inV4(value, base, bits));
}

/** Parse a valid IPv6 string into 8 16-bit groups. Accepts an embedded dotted IPv4 tail. */
export function parseV6(ip: string): number[] {
  let text = ip.toLowerCase();
  const zone = text.indexOf("%");
  if (zone >= 0) text = text.slice(0, zone);
  // Rewrite a dotted IPv4 tail ("::ffff:1.2.3.4") as two hex groups ("::ffff:102:304").
  const dotted = text.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const v = v4ToInt(dotted[2]);
    text = `${dotted[1]}${Math.floor(v / 65536).toString(16)}:${(v % 65536).toString(16)}`;
  }
  const parse = (s: string) => (s ? s.split(":").map((h) => parseInt(h, 16)) : []);
  if (!text.includes("::")) return parse(text);
  const [head, tail] = text.split("::");
  const left = parse(head);
  const right = parse(tail);
  return [...left, ...new Array(8 - left.length - right.length).fill(0), ...right];
}

function inV6(groups: number[], base: string, bits: number): boolean {
  const b = parseV6(base);
  for (let i = 0; i < 8 && bits > 0; i++, bits -= 16) {
    const take = Math.min(16, bits);
    const mask = (0xffff << (16 - take)) & 0xffff;
    if ((groups[i] & mask) !== (b[i] & mask)) return false;
  }
  return true;
}

/** The IPv4 address an IPv6 address reaches, when it embeds one. */
function embeddedV4(g: number[]): number | undefined {
  const v4 = (hi: number, lo: number) => hi * 65536 + lo;
  const zero = (from: number, to: number) => g.slice(from, to).every((x) => x === 0);
  if (zero(0, 5) && g[5] === 0xffff) return v4(g[6], g[7]); // ::ffff:a.b.c.d (mapped)
  if (zero(0, 4) && g[4] === 0xffff && g[5] === 0) return v4(g[6], g[7]); // ::ffff:0:a.b.c.d (translated)
  if (zero(0, 6)) return v4(g[6], g[7]); // ::a.b.c.d (compatible, deprecated)
  if (g[0] === 0x64 && g[1] === 0xff9b && zero(2, 6)) return v4(g[6], g[7]); // 64:ff9b::/96 NAT64
  if (g[0] === 0x64 && g[1] === 0xff9b && g[2] === 1) return v4(g[6], g[7]); // 64:ff9b:1::/48 local NAT64
  if (g[0] === 0x2002) return v4(g[1], g[2]); // 6to4
  return undefined;
}

function isBlockedV6(ip: string): boolean {
  const g = parseV6(ip);
  if (BLOCKED_V6.some(([base, bits]) => inV6(g, base, bits))) return true;
  const v4 = embeddedV4(g);
  return v4 !== undefined && isBlockedV4(v4);
}

export function isPrivate(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isBlockedV4(v4ToInt(ip));
  if (kind === 6) return isBlockedV6(ip);
  return true; // not parseable as an IP: treat as unsafe
}

const ip = { isPrivate };
export default ip;
