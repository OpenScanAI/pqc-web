// Extended certificate analysis for RPC endpoints.
// Reuses the SSRF-safe dialing pattern from scan.ts: dial the checked
// address only, SNI carries the name.
import tls from "node:tls";
import crypto from "node:crypto";
import ipaddr from "./ip";
import type { Pinned } from "./scan";

const TIMEOUT_MS = 9000;

export interface CertAnalysis {
  signatureAlgorithm: string;
  /** True when the signature algorithm is a NIST PQC algorithm (ML-DSA, SLH-DSA). */
  pqSignature: boolean;
  publicKeyAlgorithm: string;
  publicKeyDetail?: string;
  issuer: string;
  subject: string;
  subjectAltNames?: string;
  validFrom: string;
  validTo: string;
  daysToExpiry?: number;
  selfSigned: boolean;
  chainLength: number;
  serialNumber?: string;
}

// Signature-algorithm OID byte patterns inside the DER. Covers the classical
// algorithms scan.ts already matched plus the NIST PQC signature standards
// (FIPS 204 ML-DSA, FIPS 205 SLH-DSA) so deployment is detected the day a CA
// issues one.
const SIG_OIDS: Array<{ name: string; oid: number[]; pq: boolean }> = [
  { name: "ecdsa-with-SHA256", oid: [0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02], pq: false },
  { name: "ecdsa-with-SHA384", oid: [0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x03], pq: false },
  { name: "sha256WithRSAEncryption", oid: [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b], pq: false },
  { name: "sha384WithRSAEncryption", oid: [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0c], pq: false },
  { name: "sha1WithRSAEncryption", oid: [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x05], pq: false },
  // RSASSA-PSS: 1.2.840.113549.1.1.10
  { name: "RSASSA-PSS", oid: [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0a], pq: false },
  // Ed25519: 1.3.101.112
  { name: "Ed25519", oid: [0x06, 0x03, 0x2b, 0x65, 0x70], pq: false },
];

// FIPS 204 ML-DSA: 2.16.840.1.101.3.4.3.17-19
const ML_DSA_BASE = [0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03];
const ML_DSA_NAMES = ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"];
// FIPS 205 SLH-DSA: 2.16.840.1.101.3.4.3.20-31
const SLH_DSA_NAMES = [
  "SLH-DSA-SHA2-128s", "SLH-DSA-SHA2-128f",
  "SLH-DSA-SHA2-192s", "SLH-DSA-SHA2-192f",
  "SLH-DSA-SHA2-256s", "SLH-DSA-SHA2-256f",
  "SLH-DSA-SHAKE-128s", "SLH-DSA-SHAKE-128f",
  "SLH-DSA-SHAKE-192s", "SLH-DSA-SHAKE-192f",
  "SLH-DSA-SHAKE-256s", "SLH-DSA-SHAKE-256f",
];

function detectSignature(raw: Buffer): { name: string; pq: boolean } {
  for (let i = 0; i < ML_DSA_NAMES.length; i++) {
    if (raw.includes(Buffer.from([...ML_DSA_BASE, 0x11 + i]))) {
      return { name: `${ML_DSA_NAMES[i]} (FIPS 204)`, pq: true };
    }
  }
  for (let i = 0; i < SLH_DSA_NAMES.length; i++) {
    if (raw.includes(Buffer.from([...ML_DSA_BASE, 0x14 + i]))) {
      return { name: `${SLH_DSA_NAMES[i]} (FIPS 205)`, pq: true };
    }
  }
  for (const { name, oid, pq } of SIG_OIDS) {
    if (raw.includes(Buffer.from(oid))) return { name, pq };
  }
  return { name: "", pq: false };
}

function connectPinned(pin: Pinned, port: number): Promise<tls.TLSSocket> {
  return new Promise((resolve, reject) => {
    if (ipaddr.isPrivate(pin.addr)) {
      reject(new Error("refused: private address"));
      return;
    }
    const socket = tls.connect(
      { rejectUnauthorized: false, host: pin.addr, servername: pin.host, port },
      () => resolve(socket)
    );
    socket.setTimeout(TIMEOUT_MS);
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error("timeout"));
    });
    socket.once("error", reject);
  });
}

export async function analyzeCert(pin: Pinned, port: number): Promise<CertAnalysis | null> {
  try {
    const socket = await connectPinned(pin, port);
    const cert = socket.getPeerCertificate(true);
    socket.end();
    if (!cert?.raw) return null;

    const raw = cert.raw as Buffer;
    const sig = detectSignature(raw);

    let publicKeyAlgorithm = "";
    let publicKeyDetail: string | undefined;
    let subject = "";
    let subjectAltNames: string | undefined;
    let validFrom = cert.valid_from ?? "";
    let validTo = cert.valid_to ?? "";
    let serialNumber: string | undefined;

    try {
      const x509 = new crypto.X509Certificate(raw);
      const key = x509.publicKey;
      publicKeyAlgorithm = key.asymmetricKeyType ?? "";
      const details = key.asymmetricKeyDetails as { modulusLength?: number; namedCurve?: string } | undefined;
      if (details?.modulusLength) publicKeyDetail = `${details.modulusLength}-bit`;
      else if (details?.namedCurve) publicKeyDetail = details.namedCurve;
      subject = x509.subject.replace(/\n/g, ", ");
      subjectAltNames = x509.subjectAltName;
      validFrom = x509.validFrom;
      validTo = x509.validTo;
      serialNumber = x509.serialNumber;
    } catch {
      // Fall back to the fields node's legacy cert object exposes.
    }

    // Walk issuer links up the chain. The root is self-signed, so its
    // issuerCertificate is itself: stop on any self-reference or repeat,
    // not just on reaching the leaf again.
    let chainLength = 0;
    let cursor: object | undefined = cert;
    const seen = new Set<object>();
    while (cursor && typeof cursor === "object" && !seen.has(cursor)) {
      seen.add(cursor);
      chainLength += 1;
      const next: object | undefined = (cursor as { issuerCertificate?: object }).issuerCertificate;
      if (!next || next === cursor || typeof next !== "object") break;
      cursor = next;
    }

    const expiry = Date.parse(validTo);
    const daysToExpiry = Number.isNaN(expiry) ? undefined : Math.floor((expiry - Date.now()) / 86_400_000);

    const issuer =
      cert.issuer && typeof cert.issuer === "object"
        ? ((cert.issuer as Record<string, string>).O ?? (cert.issuer as Record<string, string>).CN ?? "")
        : "";

    return {
      signatureAlgorithm: sig.name,
      pqSignature: sig.pq,
      publicKeyAlgorithm,
      publicKeyDetail,
      issuer,
      subject,
      subjectAltNames,
      validFrom,
      validTo,
      daysToExpiry,
      selfSigned: subject !== "" && subject === (issuer || subject) && chainLength === 1,
      chainLength,
      serialNumber,
    };
  } catch {
    return null;
  }
}
