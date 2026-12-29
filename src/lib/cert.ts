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
  /** True for hybrid ML-DSA + classical composite signatures. */
  compositeSignature?: boolean;
  publicKeyAlgorithm: string;
  publicKeyDetail?: string;
  /** Key size in bits (RSA modulus, EC curve or 256 for Ed25519). */
  keyBits?: number;
  /** Chain validated against Node's bundled trust store; undefined when the check was inconclusive. */
  chainTrusted?: boolean;
  chainError?: string;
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

// Signature algorithms by dotted OID. The OID is read from the certificate's
// signatureAlgorithm field (not byte-searched in the whole DER, which could
// match an OID elsewhere, e.g. inside an extension).
const CLASSICAL_SIG: Record<string, string> = {
  "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
  "1.2.840.10045.4.3.3": "ecdsa-with-SHA384",
  "1.2.840.10045.4.3.4": "ecdsa-with-SHA512",
  "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
  "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
  "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
  "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
  "1.2.840.113549.1.1.10": "RSASSA-PSS",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
};
// FIPS 204 ML-DSA: 2.16.840.1.101.3.4.3.17-19; FIPS 205 SLH-DSA: .20-31
const NIST_SIG_ARC = "2.16.840.1.101.3.4.3.";
const ML_DSA_NAMES = ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"];
const SLH_DSA_NAMES = [
  "SLH-DSA-SHA2-128s", "SLH-DSA-SHA2-128f",
  "SLH-DSA-SHA2-192s", "SLH-DSA-SHA2-192f",
  "SLH-DSA-SHA2-256s", "SLH-DSA-SHA2-256f",
  "SLH-DSA-SHAKE-128s", "SLH-DSA-SHAKE-128f",
  "SLH-DSA-SHAKE-192s", "SLH-DSA-SHAKE-192f",
  "SLH-DSA-SHAKE-256s", "SLH-DSA-SHAKE-256f",
];
// IETF LAMPS composite ML-DSA signatures: 1.3.6.1.5.5.7.6.37-54 (draft arc;
// reported by OID because the draft's names have changed between revisions).
const COMPOSITE_ARC = "1.3.6.1.5.5.7.6.";

/** Read one DER TLV at `off`; returns content bounds. */
function der(buf: Buffer, off: number): { tag: number; start: number; end: number } | null {
  if (off + 2 > buf.length) return null;
  const tag = buf[off];
  let len = buf[off + 1];
  let start = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4 || start + n > buf.length) return null;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[start + i];
    start += n;
  }
  return start + len > buf.length ? null : { tag, start, end: start + len };
}

function oidToString(b: Buffer): string {
  const parts: number[] = [Math.floor(b[0] / 40), b[0] % 40];
  let v = 0;
  for (let i = 1; i < b.length; i++) {
    v = v * 128 + (b[i] & 0x7f);
    if (!(b[i] & 0x80)) {
      parts.push(v);
      v = 0;
    }
  }
  return parts.join(".");
}

/** Dotted OID of Certificate.signatureAlgorithm, or undefined if the DER is malformed. */
export function signatureOid(raw: Buffer): string | undefined {
  const cert = der(raw, 0);
  const tbs = cert && der(raw, cert.start);
  const alg = tbs && der(raw, tbs.end);
  const oid = alg && der(raw, alg.start);
  if (!oid || oid.tag !== 0x06) return undefined;
  return oidToString(raw.subarray(oid.start, oid.end));
}

export function nameSignature(oid: string | undefined): { name: string; pq: boolean; composite: boolean } {
  if (!oid) return { name: "", pq: false, composite: false };
  if (CLASSICAL_SIG[oid]) return { name: CLASSICAL_SIG[oid], pq: false, composite: false };
  if (oid.startsWith(NIST_SIG_ARC)) {
    const n = Number(oid.slice(NIST_SIG_ARC.length));
    if (n >= 17 && n <= 19) return { name: `${ML_DSA_NAMES[n - 17]} (FIPS 204)`, pq: true, composite: false };
    if (n >= 20 && n <= 31) return { name: `${SLH_DSA_NAMES[n - 20]} (FIPS 205)`, pq: true, composite: false };
  }
  if (oid.startsWith(COMPOSITE_ARC)) {
    const n = Number(oid.slice(COMPOSITE_ARC.length));
    if (n >= 37 && n <= 54) return { name: `Composite ML-DSA (OID ${oid})`, pq: true, composite: true };
  }
  return { name: `OID ${oid}`, pq: false, composite: false };
}

export function detectSignature(raw: Buffer) {
  return nameSignature(signatureOid(raw));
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

const CURVE_BITS: Record<string, number> = { prime256v1: 256, secp256r1: 256, secp384r1: 384, secp521r1: 521 };

/** Second connect with verification on: reports why the chain would be rejected. */
function checkTrust(pin: Pinned, port: number): Promise<{ trusted?: boolean; error?: string }> {
  return new Promise((resolve) => {
    if (ipaddr.isPrivate(pin.addr)) return resolve({});
    const socket = tls.connect({ rejectUnauthorized: true, host: pin.addr, servername: pin.host, port }, () => {
      socket.end();
      resolve({ trusted: true });
    });
    socket.setTimeout(TIMEOUT_MS);
    socket.once("timeout", () => {
      socket.destroy();
      resolve({});
    });
    socket.once("error", (err: NodeJS.ErrnoException) => {
      const code = err.code ?? err.message;
      // Only verification failures say anything about trust; network errors do not.
      resolve(/CERT|SELF_SIGNED|UNABLE_TO|HOSTNAME|DEPTH_ZERO|ERR_TLS_CERT/i.test(code) ? { trusted: false, error: code } : {});
    });
  });
}

export async function analyzeCert(pin: Pinned, port: number): Promise<CertAnalysis | null> {
  try {
    const [socket, trust] = await Promise.all([connectPinned(pin, port), checkTrust(pin, port)]);
    const cert = socket.getPeerCertificate(true);
    socket.end();
    if (!cert?.raw) return null;

    const raw = cert.raw as Buffer;
    const sig = detectSignature(raw);

    let publicKeyAlgorithm = "";
    let publicKeyDetail: string | undefined;
    let keyBits: number | undefined;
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
      if (details?.modulusLength) {
        publicKeyDetail = `${details.modulusLength}-bit`;
        keyBits = details.modulusLength;
      } else if (details?.namedCurve) {
        publicKeyDetail = details.namedCurve;
        keyBits = CURVE_BITS[details.namedCurve];
      } else if (publicKeyAlgorithm === "ed25519") keyBits = 256;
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
      compositeSignature: sig.composite,
      publicKeyAlgorithm,
      publicKeyDetail,
      keyBits,
      chainTrusted: trust.trusted,
      chainError: trust.error,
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
