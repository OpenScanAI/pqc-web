import type { Assessment } from "@/lib/assess";
import type { ScanResult } from "@/lib/scan";

export type FindingCategory = "drop" | "upgrade" | "later" | "fine";
export type FindingLevel = "error" | "warning" | "note" | "none";

export interface Finding {
  /** Stable rule code shared across all report formats. */
  ruleId: string;
  category: FindingCategory;
  level: FindingLevel;
  message: string;
  /** Free-form guidance when the finding needs action. */
  remediation?: string;
}

const RULES: Array<{
  ruleId: string;
  match: (text: string) => boolean;
  category: FindingCategory;
  level: FindingLevel;
  remediation?: string;
}> = [
  {
    ruleId: "PQA001",
    match: (t) => t.startsWith("TLS 1.0 is still accepted"),
    category: "drop",
    level: "error",
    remediation: "Disable TLS 1.0 at the host or CDN.",
  },
  {
    ruleId: "PQA002",
    match: (t) => t.startsWith("TLS 1.1 is still accepted"),
    category: "drop",
    level: "error",
    remediation: "Disable TLS 1.1 at the host or CDN.",
  },
  {
    ruleId: "PQA003",
    match: (t) => t.startsWith("TLS 1.0 is rejected"),
    category: "fine",
    level: "none",
  },
  {
    ruleId: "PQA004",
    match: (t) => t.startsWith("TLS 1.1 is rejected"),
    category: "fine",
    level: "none",
  },
  {
    ruleId: "PQA005",
    match: (t) => t.startsWith("TLS 1.3 is accepted"),
    category: "fine",
    level: "none",
  },
  {
    ruleId: "PQA006",
    match: (t) => t.startsWith("TLS 1.3 was not accepted"),
    category: "upgrade",
    level: "error",
    remediation: "Enable TLS 1.3 on the endpoint.",
  },
  {
    ruleId: "PQA007",
    match: (t) => t.startsWith("Default handshake used hybrid post-quantum"),
    category: "fine",
    level: "none",
  },
  {
    ruleId: "PQA008",
    match: (t) => t.startsWith("The server can do hybrid post-quantum key exchange"),
    category: "upgrade",
    level: "warning",
    remediation: "Prefer the hybrid X25519MLKEM768 group in the default handshake.",
  },
  {
    ruleId: "PQA009",
    match: (t) => t.startsWith("No hybrid post-quantum key exchange"),
    category: "upgrade",
    level: "error",
    remediation: "Enable hybrid post-quantum key exchange (X25519MLKEM768) at the host or CDN.",
  },
  {
    ruleId: "PQA010",
    match: (t) => t.startsWith("Classical X25519 is still accepted"),
    category: "fine",
    level: "none",
  },
  {
    ruleId: "PQA011",
    match: (t) => t.startsWith("Certificate signature is") && t.includes("classical"),
    category: "later",
    level: "note",
    remediation: "Track CA/Browser Forum progress on ML-DSA certificates; do not replace certificates early.",
  },
  {
    ruleId: "PQA012",
    match: (t) => t.startsWith("Key exchange measured by Cloudflare Radar") || t.startsWith("Radar reported"),
    category: "later",
    level: "note",
  },
  {
    ruleId: "PQA013",
    match: (t) => t.includes("endpoint did not respond") || t.includes("could not be resolved") || t.includes("private or reserved address"),
    category: "later",
    level: "warning",
  },
];

export function findRule(text: string) {
  for (const rule of RULES) {
    if (rule.match(text)) return rule;
  }
  return undefined;
}

export function codeForFinding(text: string): string {
  return findRule(text)?.ruleId ?? "PQA000";
}

export function categoryLevel(category: FindingCategory): FindingLevel {
  switch (category) {
    case "drop":
      return "error";
    case "upgrade":
      return "warning";
    case "later":
      return "note";
    case "fine":
      return "none";
  }
}

export function findingsFromAssessment(a: Assessment): Finding[] {
  const out: Finding[] = [];
  const push = (category: FindingCategory, items: string[]) => {
    for (const message of items) {
      const rule = findRule(message);
      out.push({
        ruleId: rule?.ruleId ?? "PQA000",
        category,
        level: rule?.level ?? categoryLevel(category),
        message,
        remediation: rule?.remediation,
      });
    }
  };
  push("drop", a.drop);
  push("upgrade", a.upgrade);
  push("later", a.later);
  push("fine", a.fine);
  return out;
}

export interface ExportInput {
  id?: string;
  target?: string;
  scannedAt?: string;
  scan: ScanResult;
  assessment: Assessment;
  previous?: { id: string; scannedAt: string; grade: string; score: number } | null;
}
