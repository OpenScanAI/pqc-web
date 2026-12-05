// CycloneDX 1.6 Cryptography Bill of Materials builder.
// Maps a ScanResult to a CBOM document with cryptographic-asset components.

import type { HandshakeResult, ScanResult } from "./scan";

export interface CbomComponent {
  type: "cryptographic-asset";
  name: string;
  bomRef: string;
  cryptoProperties?: {
    assetType: "algorithm" | "protocol" | "certificate" | "related-crypto-material";
    algorithmProperties?: {
      identifier?: string;
      primitive?: string;
    };
    protocolProperties?: {
      type?: string;
      version?: string;
    };
    certificateProperties?: {
      subjectName?: string;
      issuerName?: string;
      notValidAfter?: string;
      signatureAlgorithm?: string;
      publicKeyAlgorithm?: string;
      publicKeySize?: number;
    };
  };
}

export interface CbomDocument {
  bomFormat: "CycloneDX";
  specVersion: "1.6";
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    tools: Array<{ name: string; vendor: string; version: string }>;
  };
  components: CbomComponent[];
}

function componentForProtocol(label: string): CbomComponent {
  return {
    type: "cryptographic-asset",
    name: label,
    bomRef: `protocol-${label.replace(/\s/g, "").toLowerCase()}`,
    cryptoProperties: {
      assetType: "protocol",
      protocolProperties: { type: "TLS", version: label.replace("TLS ", "") },
    },
  };
}

function componentForGroup(group: string): CbomComponent {
  return {
    type: "cryptographic-asset",
    name: group,
    bomRef: `kex-${group.toLowerCase()}`,
    cryptoProperties: {
      assetType: "algorithm",
      algorithmProperties: {
        identifier: group,
        primitive: "key-exchange",
      },
    },
  };
}

type CbomInput = {
  target?: string;
  versions?: Record<string, { status: string; detail?: string }>;
  handshake?: Partial<HandshakeResult>;
  hybridOnly?: Partial<HandshakeResult>;
  classicalOnly?: Partial<HandshakeResult>;
  certSig?: string;
  issuer?: string;
  validTo?: string;
};

export function toCbom(result: CbomInput): CbomDocument {
  const components: CbomComponent[] = [];

  for (const [label, v] of Object.entries(result.versions ?? {})) {
    if (v.status === "accepted" || v.status === "rejected") {
      components.push(componentForProtocol(label));
    }
  }

  const handshake = result.handshake ?? {};
  if (handshake.group) {
    components.push(componentForGroup(handshake.group));
  }

  const hybridOnly = result.hybridOnly ?? {};
  if (hybridOnly.group && hybridOnly.group !== handshake.group) {
    components.push(componentForGroup(hybridOnly.group));
  }

  const classicalOnly = result.classicalOnly ?? {};
  if (classicalOnly.group && classicalOnly.group !== handshake.group) {
    components.push(componentForGroup(classicalOnly.group));
  }

  const target = result.target ?? "";

  if (result.certSig || result.issuer) {
    components.push({
      type: "cryptographic-asset",
      name: `Certificate for ${target}`,
      bomRef: "cert-leaf",
      cryptoProperties: {
        assetType: "certificate",
        certificateProperties: {
          subjectName: target,
          issuerName: result.issuer,
          notValidAfter: result.validTo,
          signatureAlgorithm: result.certSig,
        },
      },
    });
  }

  return {
    bomFormat: "CycloneDX",
    specVersion: "1.6",
    serialNumber: `urn:uuid:${crypto.randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ name: "PQCScanX", vendor: "OpenScanAI", version: "0.1.0" }],
    },
    components,
  };
}

export function downloadCbom(result: CbomInput): void {
  const cbom = toCbom(result);
  const blob = new Blob([JSON.stringify(cbom, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeTarget = (result.target ?? "unknown").replace(/[^a-z0-9.-]/gi, "_");
  a.download = `pqcscanx-${safeTarget}.cdx.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
