import { describe, it, expect } from "vitest";
import fc from "fast-check";
import net from "node:net";
import ip, { parseV6 } from "@/lib/ip";

const { isPrivate } = ip;

// Independent oracle for IPv4: Node's BlockList with the same ranges.
const V4_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];
const oracle = new net.BlockList();
for (const [base, bits] of V4_RANGES) oracle.addSubnet(base, bits, "ipv4");

const hex = (a: string) => {
  const [w, x, y, z] = a.split(".").map(Number);
  return `${((w << 8) | x).toString(16)}:${((y << 8) | z).toString(16)}`;
};

describe("isPrivate: regressions (SSRF bypasses found by these tests)", () => {
  it.each([
    "::ffff:169.254.169.254", // cloud metadata via IPv4-mapped
    "::ffff:a9fe:a9fe", // same, hex form
    "::ffff:172.16.0.1",
    "::ffff:100.64.0.1",
    "64:ff9b::a9fe:a9fe", // NAT64 to metadata
    "2002:a9fe:a9fe::1", // 6to4 to metadata
    "::ffff:0:7f00:1", // IPv4-translated loopback
    "0:0:0:0:0:ffff:7f00:1",
    "ff02::1", // multicast
    "fe81::1", // rest of fe80::/10
    "febf::1",
    "fec0::1", // site-local
    "2001:db8::1", // documentation
    "fe80::1%eth0", // zone id
  ])("%s is private", (a) => expect(isPrivate(a)).toBe(true));

  it.each(["8.8.8.8", "1.1.1.1", "104.16.132.229", "2606:4700:4700::1111", "2001:4860:4860::8888", "2a00:1450:4001::200e"])(
    "%s is public",
    (a) => expect(isPrivate(a)).toBe(false)
  );
});

describe("isPrivate: properties", () => {
  it("IPv4 agrees with an independent BlockList oracle", () => {
    fc.assert(fc.property(fc.ipV4(), (a) => isPrivate(a) === oracle.check(a, "ipv4")), { numRuns: 20000 });
  });

  it("every address inside a blocked IPv4 range is private", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: V4_RANGES.length - 1 }), fc.nat(), (i, n) => {
        const [base, bits] = V4_RANGES[i];
        const start = base.split(".").reduce((a, o) => a * 256 + Number(o), 0);
        const v = start + (n % 2 ** (32 - bits));
        const a = [24, 16, 8, 0].map((s) => Math.floor(v / 2 ** s) % 256).join(".");
        return isPrivate(a);
      }),
      { numRuns: 20000 }
    );
  });

  it("IPv6 forms that embed an IPv4 address get the IPv4 verdict", () => {
    fc.assert(
      fc.property(fc.ipV4(), (a) => {
        const want = isPrivate(a);
        return (
          isPrivate(`::ffff:${a}`) === want &&
          isPrivate(`::ffff:${hex(a)}`) === want &&
          isPrivate(`64:ff9b::${a}`) === want &&
          isPrivate(`64:ff9b::${hex(a)}`) === want &&
          isPrivate(`2002:${hex(a)}::1`) === want
        );
      }),
      { numRuns: 20000 }
    );
  });

  it("parseV6 gives 8 groups and agrees with the URL parser's normal form", () => {
    fc.assert(
      fc.property(fc.ipV6(), (a) => {
        const g = parseV6(a);
        const normal = new URL(`http://[${a}]/`).hostname.slice(1, -1);
        return g.length === 8 && g.every((x) => Number.isInteger(x) && x >= 0 && x <= 0xffff) &&
          JSON.stringify(parseV6(normal)) === JSON.stringify(g);
      }),
      { numRuns: 20000 }
    );
  });

  it("the verdict does not depend on how an IPv6 address is written", () => {
    fc.assert(
      fc.property(fc.ipV6(), (a) => {
        const full = parseV6(a).map((x) => x.toString(16).padStart(4, "0")).join(":");
        return isPrivate(a) === isPrivate(full) && isPrivate(a) === isPrivate(a.toUpperCase());
      }),
      { numRuns: 20000 }
    );
  });

  it("anything that is not an IP address is treated as unsafe", () => {
    fc.assert(fc.property(fc.string(), (s) => net.isIP(s) !== 0 || isPrivate(s)));
  });
});
