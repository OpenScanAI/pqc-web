import { describe, it, expect } from "vitest";
import { toCbom, type CbomDocument } from "@/lib/cbom";
import type { ScanResult } from "@/lib/scan";

function baseResult(): ScanResult {
  return {
    target: "example.com:443",
    versions: {
      "TLS 1.0": { status: "rejected" },
      "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" },
      "TLS 1.3": { status: "accepted" },
    },
    handshake: { ok: true, protocol: "TLSv1.3", cipher: "TLS_AES_256_GCM_SHA384", group: "X25519MLKEM768" },
    classicalOnly: { ok: true, measured: true, group: "X25519" },
    hybridOnly: { ok: true, measured: true, group: "X25519MLKEM768" },
    certSig: "ecdsa-with-SHA256",
    issuer: "DigiCert Inc",
    validTo: "Dec 31 23:59:59 2025 GMT",
    edge: "Cloudflare",
  };
}

function collectBomRefs(doc: CbomDocument): string[] {
  return doc.components.map((c) => c.bomRef);
}

describe("toCbom", () => {
  it("produces a CycloneDX 1.6 document", () => {
    const doc = toCbom(baseResult());
    expect(doc.bomFormat).toBe("CycloneDX");
    expect(doc.specVersion).toBe("1.6");
    expect(doc.serialNumber).toMatch(/^urn:uuid:[0-9a-f-]{36}$/);
    expect(doc.metadata.tools[0]).toMatchObject({ name: "PQCScanX", vendor: "OpenScanAI" });
  });

  it("includes accepted and rejected protocols", () => {
    const doc = toCbom(baseResult());
    const refs = collectBomRefs(doc);
    expect(refs).toContain("protocol-tls1.2");
    expect(refs).toContain("protocol-tls1.3");
    expect(refs).toContain("protocol-tls1.0");
    expect(refs).toContain("protocol-tls1.1");
  });

  it("skips unreachable or unclear protocols", () => {
    const result = baseResult();
    result.versions["TLS 1.0"] = { status: "unreachable" };
    result.versions["TLS 1.1"] = { status: "unclear" };
    const refs = collectBomRefs(toCbom(result));
    expect(refs).not.toContain("protocol-tls1.0");
    expect(refs).not.toContain("protocol-tls1.1");
  });

  it("includes the negotiated and probed key exchange groups", () => {
    const doc = toCbom(baseResult());
    const refs = collectBomRefs(doc);
    expect(refs).toContain("kex-x25519mlkem768");
    expect(refs).toContain("kex-x25519");
  });

  it("does not duplicate the default group when it matches a forced probe", () => {
    const result = baseResult();
    result.handshake.group = "X25519MLKEM768";
    result.hybridOnly.group = "X25519MLKEM768";
    const refs = collectBomRefs(toCbom(result));
    expect(refs.filter((r) => r === "kex-x25519mlkem768")).toHaveLength(1);
  });

  it("includes certificate properties when cert data is present", () => {
    const doc = toCbom(baseResult());
    const cert = doc.components.find((c) => c.bomRef === "cert-leaf");
    expect(cert).toBeDefined();
    expect(cert!.cryptoProperties?.assetType).toBe("certificate");
    expect(cert!.cryptoProperties?.certificateProperties).toMatchObject({
      subjectName: "example.com:443",
      issuerName: "DigiCert Inc",
      notValidAfter: "Dec 31 23:59:59 2025 GMT",
      signatureAlgorithm: "ecdsa-with-SHA256",
    });
  });

  it("omits the certificate component when no cert data is present", () => {
    const result = baseResult();
    result.certSig = "";
    result.issuer = "";
    const refs = collectBomRefs(toCbom(result));
    expect(refs).not.toContain("cert-leaf");
  });
});
