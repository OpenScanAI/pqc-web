// CycloneDX 1.6 Cryptography Bill of Materials for a scan: protocols,
// key exchange groups and the certificate as cryptographic-asset components.
import type { StoredPayload } from "./diff";

const KEM_GROUPS = /MLKEM|KYBER/i;

export function toCbom(p: StoredPayload) {
  const components: unknown[] = [];

  for (const [label, r] of Object.entries(p.versions)) {
    if (r.status !== "accepted") continue;
    const version = label.replace("TLS ", "");
    components.push({
      type: "cryptographic-asset",
      "bom-ref": `protocol-tls-${version}`,
      name: label,
      cryptoProperties: {
        assetType: "protocol",
        protocolProperties: {
          type: "tls",
          version,
          ...(version === "1.3" && p.handshake.cipher ? { cipherSuites: [{ name: p.handshake.cipher }] } : {}),
        },
      },
    });
  }

  const groups = p.groups ?? (p.handshake.group ? { [p.handshake.group]: true } : {});
  for (const [g, ok] of Object.entries(groups)) {
    if (!ok) continue;
    components.push({
      type: "cryptographic-asset",
      "bom-ref": `algorithm-${g}`,
      name: g,
      cryptoProperties: {
        assetType: "algorithm",
        algorithmProperties: {
          primitive: KEM_GROUPS.test(g) ? "kem" : "key-agree",
          cryptoFunctions: ["keygen", KEM_GROUPS.test(g) ? "encapsulate" : "keyderive"],
          ...(KEM_GROUPS.test(g) ? { nistQuantumSecurityLevel: /1024/.test(g) ? 5 : 3 } : { nistQuantumSecurityLevel: 0 }),
        },
      },
    });
  }

  if (p.certSig) {
    const c = p.cert;
    components.push({
      type: "cryptographic-asset",
      "bom-ref": "certificate-leaf",
      name: c?.subject || p.target,
      cryptoProperties: {
        assetType: "certificate",
        certificateProperties: {
          issuerName: p.issuer || undefined,
          notValidAfter: c?.validTo ? new Date(c.validTo).toISOString() : undefined,
          signatureAlgorithmRef: `algorithm-sig-${p.certSig}`,
        },
      },
    });
    components.push({
      type: "cryptographic-asset",
      "bom-ref": `algorithm-sig-${p.certSig}`,
      name: p.certSig,
      cryptoProperties: {
        assetType: "algorithm",
        algorithmProperties: { primitive: "signature", cryptoFunctions: ["sign"], nistQuantumSecurityLevel: /ml-dsa|slh-dsa/i.test(p.certSig) ? 3 : 0 },
      },
    });
  }

  return {
    bomFormat: "CycloneDX",
    specVersion: "1.6",
    serialNumber: `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: (p as { scannedAt?: string }).scannedAt ?? new Date().toISOString(),
      tools: { components: [{ type: "application", name: "PQCScanX" }] },
      component: { type: "application", name: p.target, "bom-ref": "target" },
    },
    components,
  };
}
