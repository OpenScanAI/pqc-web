// Minimal X.509 certificate helpers. Parses the signatureAlgorithm OID from
// the raw DER instead of byte-searching the whole certificate.

const SIG_OIDS: Array<[string, string]> = [
  // Classical RSA / ECDSA
  ["1.2.840.113549.1.1.11", "sha256WithRSAEncryption"],
  ["1.2.840.113549.1.1.12", "sha384WithRSAEncryption"],
  ["1.2.840.113549.1.1.13", "sha512WithRSAEncryption"],
  ["1.2.840.113549.1.1.5", "sha1WithRSAEncryption"],
  ["1.2.840.10045.4.3.2", "ecdsa-with-SHA256"],
  ["1.2.840.10045.4.3.3", "ecdsa-with-SHA384"],
  ["1.2.840.10045.4.3.4", "ecdsa-with-SHA512"],
  ["1.2.840.10045.4.1", "ecdsa-with-SHA1"],

  // NIST ML-DSA (FIPS 204)
  ["2.16.840.1.101.3.4.3.17", "ML-DSA-44"],
  ["2.16.840.1.101.3.4.3.18", "ML-DSA-65"],
  ["2.16.840.1.101.3.4.3.19", "ML-DSA-87"],

  // NIST SLH-DSA (FIPS 205) - SHA2 family
  ["2.16.840.1.101.3.4.3.20", "SLH-DSA-SHA2-128s"],
  ["2.16.840.1.101.3.4.3.21", "SLH-DSA-SHA2-128f"],
  ["2.16.840.1.101.3.4.3.22", "SLH-DSA-SHA2-192s"],
  ["2.16.840.1.101.3.4.3.23", "SLH-DSA-SHA2-192f"],
  ["2.16.840.1.101.3.4.3.24", "SLH-DSA-SHA2-256s"],
  ["2.16.840.1.101.3.4.3.25", "SLH-DSA-SHA2-256f"],
  // NIST SLH-DSA - SHAKE family
  ["2.16.840.1.101.3.4.3.26", "SLH-DSA-SHAKE-128s"],
  ["2.16.840.1.101.3.4.3.27", "SLH-DSA-SHAKE-128f"],
  ["2.16.840.1.101.3.4.3.28", "SLH-DSA-SHAKE-192s"],
  ["2.16.840.1.101.3.4.3.29", "SLH-DSA-SHAKE-192f"],
  ["2.16.840.1.101.3.4.3.30", "SLH-DSA-SHAKE-256s"],
  ["2.16.840.1.101.3.4.3.31", "SLH-DSA-SHAKE-256f"],

  // IETF composite ML-DSA (draft-ietf-lamps-pq-composite-sigs)
  ["2.16.840.1.114027.80.8.1.1", "ML-DSA-44-RSA2048-PSS"],
  ["2.16.840.1.114027.80.8.1.2", "ML-DSA-44-RSA2048-PKCS15"],
  ["2.16.840.1.114027.80.8.1.3", "ML-DSA-44-Ed25519"],
  ["2.16.840.1.114027.80.8.1.5", "ML-DSA-65-RSA3072-PSS"],
  ["2.16.840.1.114027.80.8.1.6", "ML-DSA-65-RSA3072-PKCS15"],
  ["2.16.840.1.114027.80.8.1.7", "ML-DSA-65-ECDSA-P256"],
  ["2.16.840.1.114027.80.8.1.8", "ML-DSA-65-ECDSA-brainpoolP256r1"],
  ["2.16.840.1.114027.80.8.1.9", "ML-DSA-65-Ed25519"],
  ["2.16.840.1.114027.80.8.1.10", "ML-DSA-87-ECDSA-P384"],
  ["2.16.840.1.114027.80.8.1.11", "ML-DSA-87-ECDSA-brainpoolP384r1"],
  ["2.16.840.1.114027.80.8.1.12", "ML-DSA-87-Ed448"],
];

const SIG_NAMES = new Map(SIG_OIDS);

export function nameForSignatureOid(oid: string): string {
  return SIG_NAMES.get(oid) ?? oid;
}

export function isPqSignature(name: string): boolean {
  return (name.startsWith("ML-DSA") || name.startsWith("SLH-DSA")) && !isCompositeSignature(name);
}

export function isCompositeSignature(name: string): boolean {
  return name.includes("-RSA") || name.includes("-ECDSA") || name.includes("-Ed25519") || name.includes("-Ed448");
}

interface Asn1Node {
  tag: number;
  value: Buffer;
  children?: Asn1Node[];
}

function readLength(buf: Buffer, offset: number): { length: number; next: number } {
  if (offset >= buf.length) throw new Error("ASN.1 length truncated");
  const first = buf[offset];
  if ((first & 0x80) === 0) {
    return { length: first, next: offset + 1 };
  }
  const numBytes = first & 0x7f;
  if (numBytes === 0 || offset + numBytes >= buf.length) throw new Error("ASN.1 indefinite/long length");
  let length = 0;
  for (let i = 0; i < numBytes; i++) {
    length = length * 256 + buf[offset + 1 + i];
  }
  return { length, next: offset + 1 + numBytes };
}

function parseNode(buf: Buffer, offset: number): { node: Asn1Node; next: number } {
  if (offset >= buf.length) throw new Error("ASN.1 tag truncated");
  const tag = buf[offset];
  const { length, next } = readLength(buf, offset + 1);
  if (next + length > buf.length) throw new Error("ASN.1 value truncated");
  const value = buf.subarray(next, next + length);

  const node: Asn1Node = { tag, value };
  if (tag === 0x30 || tag === 0x31) {
    node.children = [];
    let childOffset = 0;
    while (childOffset < value.length) {
      const child = parseNode(value, childOffset);
      node.children.push(child.node);
      childOffset = child.next;
    }
  }

  return { node, next: next + length };
}

function parseOid(buf: Buffer): string {
  if (buf.length === 0) return "";
  const first = buf[0];
  const parts = [Math.floor(first / 40), first % 40];
  let value = 0;
  for (let i = 1; i < buf.length; i++) {
    const b = buf[i];
    value = value * 128 + (b & 0x7f);
    if ((b & 0x80) === 0) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join(".");
}

/**
 * Extract the certificate signatureAlgorithm OID from raw DER.
 * Returns undefined if the DER is not a well-formed certificate.
 */
export function parseSignatureAlgorithmOid(der: Buffer): string | undefined {
  try {
    const cert = parseNode(der, 0).node;
    if (cert.tag !== 0x30 || !cert.children || cert.children.length < 2) return undefined;
    const algId = cert.children[1];
    if (algId.tag !== 0x30 || !algId.children || algId.children.length < 1) return undefined;
    const oidNode = algId.children[0];
    if (oidNode.tag !== 0x06) return undefined;
    return parseOid(oidNode.value);
  } catch {
    return undefined;
  }
}

export function readCertSignatureAlgorithm(raw: Buffer | Uint8Array): string {
  const oid = parseSignatureAlgorithmOid(Buffer.isBuffer(raw) ? raw : Buffer.from(raw));
  return oid ? nameForSignatureOid(oid) : "";
}
