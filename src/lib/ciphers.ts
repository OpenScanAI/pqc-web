// Cipher suite candidates and strength classes for the per-suite probe.
// 3DES, RC4 and export suites are not offered by this runtime's OpenSSL, so
// they cannot be probed; the scan says so instead of reporting them absent.
export const TLS13_SUITES = ["TLS_AES_256_GCM_SHA384", "TLS_AES_128_GCM_SHA256", "TLS_CHACHA20_POLY1305_SHA256"];

export const TLS12_SUITES = [
  "ECDHE-ECDSA-AES256-GCM-SHA384", "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-AES128-GCM-SHA256", "ECDHE-RSA-AES128-GCM-SHA256",
  "ECDHE-ECDSA-CHACHA20-POLY1305", "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-RSA-AES256-SHA384", "ECDHE-RSA-AES128-SHA256",
  "ECDHE-RSA-AES256-SHA", "ECDHE-RSA-AES128-SHA",
  "AES256-GCM-SHA384", "AES128-GCM-SHA256", "AES256-SHA", "AES128-SHA",
  "DES-CBC3-SHA", "RC4-SHA",
];

export type CipherClass = "strong" | "cbc" | "no-forward-secrecy" | "weak";

/** Classify a suite name (OpenSSL or IANA style). Worst property wins. */
export function classifyCipher(name: string): CipherClass {
  const n = name.toUpperCase();
  if (/RC4|3DES|DES-CBC3|EXPORT|NULL|MD5|(^|[-_])DES[-_]/.test(n)) return "weak";
  if (n.startsWith("TLS_")) return "strong"; // TLS 1.3: AEAD only, always forward secret
  const aead = /GCM|CHACHA20|POLY1305|CCM/.test(n);
  if (!aead) return "cbc";
  if (!/^(ECDHE|DHE)/.test(n)) return "no-forward-secrecy";
  return "strong";
}

export interface CipherSupport {
  tls12: string[];
  tls13: string[];
}
