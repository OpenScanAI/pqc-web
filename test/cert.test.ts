import { describe, it, expect } from "vitest";
import {
  isCompositeSignature,
  isPqSignature,
  nameForSignatureOid,
  parseSignatureAlgorithmOid,
  readCertSignatureAlgorithm,
} from "@/lib/cert";

// Minimal DER helpers to build certificate fixtures.
function derTag(tag: number, ...children: number[][]): number[] {
  const body = children.flat();
  if (body.length < 128) return [tag, body.length, ...body];
  const len = body.length;
  const bytes: number[] = [];
  let t = len;
  while (t > 0) {
    bytes.unshift(t & 0xff);
    t >>= 8;
  }
  return [tag, 0x80 | bytes.length, ...bytes, ...body];
}

function derOid(dotted: string): number[] {
  const parts = dotted.split(".").map(Number);
  const out = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    const v = parts[i];
    const bytes: number[] = [];
    let t = v;
    do {
      bytes.unshift((t & 0x7f) | 0x80);
      t >>= 7;
    } while (t > 0);
    bytes[bytes.length - 1] &= 0x7f;
    out.push(...bytes);
  }
  return derTag(0x06, out);
}

function derNull(): number[] {
  return [0x05, 0x00];
}

function certificateWithSignatureOid(oid: string): Buffer {
  const tbs = derTag(0x30, derTag(0x02, [0x00])); // tbsCertificate: INTEGER 0
  const algId = derTag(0x30, derOid(oid), derNull());
  const sig = derTag(0x03, [0x00, 0x00]); // BIT STRING
  return Buffer.from(derTag(0x30, tbs, algId, sig));
}

describe("certificate signature OID parsing", () => {
  it("recognises ML-DSA-44", () => {
    const der = certificateWithSignatureOid("2.16.840.1.101.3.4.3.17");
    expect(parseSignatureAlgorithmOid(der)).toBe("2.16.840.1.101.3.4.3.17");
    expect(readCertSignatureAlgorithm(der)).toBe("ML-DSA-44");
    expect(isPqSignature("ML-DSA-44")).toBe(true);
    expect(isCompositeSignature("ML-DSA-44")).toBe(false);
  });

  it("recognises ML-DSA-65", () => {
    const der = certificateWithSignatureOid("2.16.840.1.101.3.4.3.18");
    expect(readCertSignatureAlgorithm(der)).toBe("ML-DSA-65");
  });

  it("recognises ML-DSA-87", () => {
    const der = certificateWithSignatureOid("2.16.840.1.101.3.4.3.19");
    expect(readCertSignatureAlgorithm(der)).toBe("ML-DSA-87");
  });

  it("recognises SLH-DSA variants", () => {
    expect(nameForSignatureOid("2.16.840.1.101.3.4.3.20")).toBe("SLH-DSA-SHA2-128s");
    expect(nameForSignatureOid("2.16.840.1.101.3.4.3.31")).toBe("SLH-DSA-SHAKE-256f");
  });

  it("recognises a composite ML-DSA + ECDSA signature", () => {
    const der = certificateWithSignatureOid("2.16.840.1.114027.80.8.1.7");
    expect(readCertSignatureAlgorithm(der)).toBe("ML-DSA-65-ECDSA-P256");
    expect(isCompositeSignature("ML-DSA-65-ECDSA-P256")).toBe(true);
    expect(isPqSignature("ML-DSA-65-ECDSA-P256")).toBe(false);
  });

  it("returns the dotted OID for unknown signatures", () => {
    const der = certificateWithSignatureOid("1.2.3.4.5.6.7.8.9");
    expect(readCertSignatureAlgorithm(der)).toBe("1.2.3.4.5.6.7.8.9");
  });

  it("returns empty string for malformed DER", () => {
    expect(readCertSignatureAlgorithm(Buffer.from([0x00, 0x00]))).toBe("");
  });

  it("still recognises classical signatures", () => {
    expect(nameForSignatureOid("1.2.840.113549.1.1.11")).toBe("sha256WithRSAEncryption");
    expect(nameForSignatureOid("1.2.840.10045.4.3.2")).toBe("ecdsa-with-SHA256");
  });
});
