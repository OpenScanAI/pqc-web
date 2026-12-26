import { describe, it, expect } from "vitest";
import { assess } from "@/lib/assess";
import {
  buildExport,
  EXPORT_FORMATS,
  fileExtension,
  findingsFromAssessment,
  isExportFormat,
  mimeType,
} from "@/lib/export";

const scan = {
  target: "example.com:443",
  versions: {
    "TLS 1.0": { status: "rejected" as const },
    "TLS 1.1": { status: "rejected" as const },
    "TLS 1.2": { status: "accepted" as const },
    "TLS 1.3": { status: "accepted" as const },
  },
  handshake: { ok: true, protocol: "TLSv1.3", cipher: "TLS_AES_128_GCM_SHA256", group: "X25519MLKEM768" },
  classicalOnly: { ok: true },
  hybridOnly: { ok: true },
  certSig: "ecdsa-with-SHA256",
  issuer: "DigiCert Inc",
  validTo: "Dec 31 2025",
  edge: "Cloudflare",
  source: "tls-probe" as const,
};

const assessment = assess(scan);
const input = { id: "abc123", target: "example.com:443", scannedAt: "2025-01-01T00:00:00.000Z", scan, assessment };

describe("export format helpers", () => {
  it("recognises valid formats", () => {
    for (const f of EXPORT_FORMATS) expect(isExportFormat(f)).toBe(true);
    expect(isExportFormat("pdf")).toBe(false);
    expect(isExportFormat("xml")).toBe(false);
  });

  it("returns consistent MIME types and extensions", () => {
    expect(mimeType("json")).toBe("application/json");
    expect(mimeType("csv")).toBe("text/csv");
    expect(mimeType("sarif")).toBe("application/sarif+json");
    expect(mimeType("html")).toBe("text/html");
    expect(EXPORT_FORMATS.every((f) => fileExtension(f))).toBeTruthy();
  });
});

describe("JSON export", () => {
  it("round-trips scan, assessment and metadata", () => {
    const parsed = JSON.parse(buildExport("json", input));
    expect(parsed.id).toBe(input.id);
    expect(parsed.target).toBe(input.target);
    expect(parsed.assessment.grade).toBe(assessment.grade);
    expect(parsed.scan.handshake.group).toBe("X25519MLKEM768");
  });
});

describe("CSV export", () => {
  it("has a header and one row per finding plus one per version", () => {
    const csv = buildExport("csv", input);
    const rows = csv.trim().split("\n");
    expect(rows[0]).toBe("ruleId,category,level,target,scannedAt,message,remediation");
    const findingCount = findingsFromAssessment(assessment).length;
    expect(rows.length).toBe(1 + findingCount + Object.keys(scan.versions).length);
  });

  it("escapes commas and quotes", () => {
    const a = {
      ...assessment,
      drop: ['TLS 1.0 is still accepted. Turn it off., "now"'],
    };
    const csv = buildExport("csv", { ...input, assessment: a });
    expect(csv).toContain('"TLS 1.0 is still accepted. Turn it off., ""now"""');
  });
});

describe("SARIF export", () => {
  it("produces valid SARIF 2.1.0 structure", () => {
    const sarif = JSON.parse(buildExport("sarif", input));
    expect(sarif.$schema).toContain("sarif-2.1.0");
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs).toHaveLength(1);

    const run = sarif.runs[0];
    expect(run.tool.driver.name).toBe("PQCScanX");
    expect(Array.isArray(run.tool.driver.rules)).toBe(true);
    expect(Array.isArray(run.results)).toBe(true);

    const ruleIds = new Set(run.tool.driver.rules.map((r: { id: string }) => r.id));
    for (const result of run.results) {
      expect(ruleIds.has(result.ruleId)).toBe(true);
      expect(["error", "warning", "note", "none"]).toContain(result.level);
      expect(typeof result.message.text).toBe("string");
    }
  });

  it("includes a rule definition for every emitted finding", () => {
    const sarif = JSON.parse(buildExport("sarif", input));
    const ruleMap = new Map<string, { id: string; defaultConfiguration: { level: string } }>(
      sarif.runs[0].tool.driver.rules.map((r: { id: string; defaultConfiguration: { level: string } }) => [r.id, r])
    );
    for (const result of sarif.runs[0].results) {
      const rule = ruleMap.get(result.ruleId);
      expect(rule).toBeDefined();
      expect(rule!.defaultConfiguration.level).toBe(result.level);
    }
  });
});

describe("HTML export", () => {
  it("is a standalone HTML document with the grade and target", () => {
    const html = buildExport("html", input);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain(input.target);
    expect(html).toContain(assessment.grade);
    expect(html).toContain(assessment.summary);
  });

  it("escapes finding messages", () => {
    const a = { ...assessment, drop: ["<script>alert(1)</script>"] };
    const html = buildExport("html", { ...input, assessment: a });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});

describe("finding codes", () => {
  it("assigns stable PQA codes to known findings", () => {
    const findings = findingsFromAssessment(assessment);
    const codes = findings.map((f) => f.ruleId);
    expect(codes.every((c) => /^PQA\d{3,4}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBeLessThanOrEqual(codes.length);
  });

  it("maps every current assess() output to a non-zero code", () => {
    const findings = findingsFromAssessment(assessment);
    expect(findings.some((f) => f.ruleId === "PQA000")).toBe(false);
  });
});
