import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mergeResults, probeScan, type ScanResult } from "@/lib/scan";

function baseProbe(): ScanResult {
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
    validTo: "Dec 31 2025 GMT",
    edge: "Cloudflare",
    source: "tls-probe",
  };
}

function baseRadar(): ScanResult {
  return {
    target: "example.com:443",
    versions: {
      "TLS 1.0": { status: "unmeasured" },
      "TLS 1.1": { status: "unmeasured" },
      "TLS 1.2": { status: "unmeasured" },
      "TLS 1.3": { status: "accepted", detail: "Key exchange negotiated by Cloudflare Radar" },
    },
    handshake: { ok: true, protocol: "TLSv1.3", group: "X25519MLKEM768" },
    classicalOnly: { ok: false, measured: false, group: "X25519" },
    hybridOnly: { ok: true, measured: true, group: "X25519MLKEM768" },
    certSig: "",
    issuer: "",
    validTo: "",
    edge: "Cloudflare",
    source: "radar",
    limitations: ["Radar limitation"],
  };
}

describe("mergeResults", () => {
  it("prefers probe versions over radar versions", () => {
    const merged = mergeResults(baseProbe(), baseRadar());
    expect(merged.versions["TLS 1.0"].status).toBe("rejected");
    expect(merged.versions["TLS 1.3"].status).toBe("accepted");
  });

  it("falls back to radar versions when probe has none", () => {
    const probe = baseProbe();
    probe.versions = {};
    const merged = mergeResults(probe, baseRadar());
    expect(merged.versions["TLS 1.3"].status).toBe("accepted");
  });

  it("fills in missing handshake group from radar", () => {
    const probe = baseProbe();
    probe.handshake.group = undefined;
    const merged = mergeResults(probe, baseRadar());
    expect(merged.handshake.group).toBe("X25519MLKEM768");
  });

  it("keeps probe handshake group when present", () => {
    const probe = baseProbe();
    probe.handshake.group = "X25519";
    const merged = mergeResults(probe, baseRadar());
    expect(merged.handshake.group).toBe("X25519");
  });

  it("fills in certificate details from radar when probe lacks them", () => {
    const probe = baseProbe();
    probe.certSig = "";
    probe.issuer = "";
    probe.validTo = "";
    const radar = baseRadar();
    radar.certSig = "sha256WithRSAEncryption";
    radar.issuer = "Let's Encrypt";
    radar.validTo = "Jan 1 2026 GMT";
    const merged = mergeResults(probe, radar);
    expect(merged.certSig).toBe("sha256WithRSAEncryption");
    expect(merged.issuer).toBe("Let's Encrypt");
    expect(merged.validTo).toBe("Jan 1 2026 GMT");
  });

  it("marks source as tls-probe and preserves limitations", () => {
    const merged = mergeResults(baseProbe(), baseRadar());
    expect(merged.source).toBe("tls-probe");
    expect(merged.limitations).toContain("Radar limitation");
    expect(merged.limitations).toContain("Key exchange cross-checked with Cloudflare Radar.");
  });
});

describe("probeScan", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it("throws ScannerUnavailableError when SCANNER_URL is not set", async () => {
    delete process.env.SCANNER_URL;
    await expect(probeScan("example.com:443")).rejects.toThrow("SCANNER_URL is not configured");
  });

  it("calls the probe service with the shared token", async () => {
    process.env.SCANNER_URL = "https://scanner.example";
    process.env.SCANNER_TOKEN = "secret";
    const result = baseProbe();
    const fetchMock = vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, result }), { status: 200 })
    );

    const got = await probeScan("example.com:443");
    expect(got.target).toBe("example.com:443");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://scanner.example/probe",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer secret",
        }),
        body: JSON.stringify({ host: "example.com", port: 443 }),
      })
    );
  });

  it("retries once on network error then throws", async () => {
    process.env.SCANNER_URL = "https://scanner.example";
    process.env.SCANNER_TOKEN = "secret";
    const fetchMock = vi
      .mocked(globalThis.fetch)
      .mockRejectedValueOnce(new Error("network error"))
      .mockRejectedValueOnce(new Error("network error"));

    await expect(probeScan("example.com:443")).rejects.toThrow("network error");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
