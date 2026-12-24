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

describe("signature algorithm parsing", () => {
  const tlv = (tag: number, ...c: Buffer[]) => {
    const body = Buffer.concat(c);
    return Buffer.concat([Buffer.from([tag, body.length]), body]);
  };
  const oid = (bytes: number[]) => tlv(0x06, Buffer.from(bytes));
  // Certificate ::= SEQ { tbs SEQ{}, sigAlg SEQ{ OID }, sigValue BIT STRING }
  const certWith = (sigOid: number[], tbsExtra = Buffer.alloc(0)) =>
    tlv(0x30, tlv(0x30, tbsExtra), tlv(0x30, oid(sigOid)), tlv(0x03, Buffer.from([0])));
  const NIST = [0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03];

  it("names ML-DSA, SLH-DSA, composite and classical OIDs", async () => {
    const { detectSignature } = await import("@/lib/cert");
    expect(detectSignature(certWith([...NIST, 0x12]))).toMatchObject({ name: "ML-DSA-65 (FIPS 204)", pq: true });
    expect(detectSignature(certWith([...NIST, 0x14])).name).toContain("SLH-DSA-SHA2-128s");
    expect(detectSignature(certWith([0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x06, 0x28]))).toMatchObject({ pq: true, composite: true });
    expect(detectSignature(certWith([0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02]))).toMatchObject({ name: "ecdsa-with-SHA256", pq: false });
  });
  it("reads the signatureAlgorithm field, not an OID elsewhere in the DER", async () => {
    const { detectSignature } = await import("@/lib/cert");
    const decoy = oid([...NIST, 0x12]); // ML-DSA-65 OID inside tbs
    expect(detectSignature(certWith([0x2b, 0x65, 0x70], decoy)).name).toBe("Ed25519");
  });
  it("reports an unknown OID instead of blank", async () => {
    const { detectSignature } = await import("@/lib/cert");
    expect(detectSignature(certWith([0x2b, 0x06, 0x01, 0x04, 0x01, 0x01])).name).toBe("OID 1.3.6.1.4.1.1");
  });
});
