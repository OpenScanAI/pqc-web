import { describe, it, expect, vi } from "vitest";
import { toSarif, toCsv, toHtml, RULE_IDS } from "@/lib/export";
import { toCbom } from "@/lib/cbom";
import { assess } from "@/lib/assess";
import type { StoredPayload } from "@/lib/diff";
import type { ScanResult } from "@/lib/scan";

function payload(over: Partial<ScanResult> = {}): StoredPayload {
  const s: ScanResult = {
    target: "x.example:443",
    versions: {
      "TLS 1.0": { status: "accepted" }, "TLS 1.1": { status: "rejected" },
      "TLS 1.2": { status: "accepted" }, "TLS 1.3": { status: "accepted", detail: "TLSv1.3" },
    },
    handshake: { ok: true, cipher: "TLS_AES_256_GCM_SHA384", group: "X25519" },
    classicalOnly: { ok: true }, hybridOnly: { ok: false },
    certSig: "ecdsa-with-SHA256", issuer: "Test CA", validTo: "", edge: "unknown", source: "tls-probe",
    groups: { X25519: true, X25519MLKEM768: false },
    ...over,
  };
  return { ...s, assessment: assess(s) };
}

describe("exports", () => {
  it("SARIF has rules with stable ids and one result per finding", () => {
    const s = toSarif(payload());
    expect(s.version).toBe("2.1.0");
    const ids = s.runs[0].results.map((r) => r.ruleId);
    expect(ids).toEqual(expect.arrayContaining([RULE_IDS.LEGACY_TLS10.id, RULE_IDS.PQ_KEX_MISSING.id, RULE_IDS.CERT_CLASSICAL.id]));
    const ruleIds = new Set(s.runs[0].tool.driver.rules.map((r) => r.id));
    for (const id of ids) expect(ruleIds.has(id)).toBe(true);
  });
  it("CSV is one row per check and neutralises formulas", () => {
    const csv = toCsv(payload({ certSig: "=cmd|' /C calc'!A0" }));
    expect(csv.split("\n")[0]).toBe("check,status,detail");
    expect(csv).toContain("TLS 1.0,accepted,");
    expect(csv).toContain("'=cmd");
  });
  it("HTML escapes the target", () => {
    expect(toHtml(payload({ target: '<script>alert(1)</script>:443' }))).not.toContain("<script>alert");
  });
  it("CBOM is CycloneDX 1.6 with protocol, algorithm and certificate assets", () => {
    const b = toCbom(payload({ groups: { X25519: true, X25519MLKEM768: true }, handshake: { ok: true, group: "X25519MLKEM768" } }));
    expect(b).toMatchObject({ bomFormat: "CycloneDX", specVersion: "1.6" });
    const types = (b.components as Array<{ cryptoProperties: { assetType: string } }>).map((c) => c.cryptoProperties.assetType);
    expect(types).toEqual(expect.arrayContaining(["protocol", "algorithm", "certificate"]));
    const names = (b.components as Array<{ name: string }>).map((c) => c.name);
    expect(names).toContain("X25519MLKEM768");
    expect(names).not.toContain("TLS 1.1"); // rejected versions are not assets
    const refs = (b.components as Array<{ "bom-ref": string }>).map((c) => c["bom-ref"]);
    expect(new Set(refs).size).toBe(refs.length);
  });
});

describe("history route formats", () => {
  it("serves downloads, 404s unknown ids and rejects bad formats", async () => {
    vi.resetModules();
    const p = payload();
    vi.doMock("@/lib/history", () => ({
      getScan: async (id: string) => (id === "abc" ? { id: "abc", target: p.target, data: p } : undefined),
    }));
    const { GET } = await import("@/app/api/history/[id]/route");
    const call = (id: string, q: string) => GET(new Request(`http://t/api/history/${id}${q}`), { params: Promise.resolve({ id }) });
    const sarif = await call("abc", "?format=sarif");
    expect(sarif.headers.get("content-disposition")).toContain("pqc-abc.sarif");
    expect(JSON.parse(await sarif.text()).version).toBe("2.1.0");
    expect((await call("nope", "?format=csv")).status).toBe(404);
    expect((await call("abc", "?format=pdf")).status).toBe(400);
    expect((await call("abc", "")).status).toBe(200);
  });
});
