import { findingsFromAssessment, type ExportInput } from "./codes";

interface SarifRule {
  id: string;
  name: string;
  shortDescription: { text: string };
  fullDescription: { text: string };
  defaultConfiguration: { level: "error" | "warning" | "note" | "none" };
}

interface SarifResult {
  ruleId: string;
  level: "error" | "warning" | "note" | "none";
  message: { text: string };
  locations?: Array<{
    physicalLocation: {
      artifactLocation: { uri: string };
      region: { startLine: number; startColumn: number };
    };
  }>;
}

export function toSarif(input: ExportInput): string {
  const findings = findingsFromAssessment(input.assessment);

  const rulesById = new Map<string, SarifRule>();
  for (const f of findings) {
    if (rulesById.has(f.ruleId)) continue;
    rulesById.set(f.ruleId, {
      id: f.ruleId,
      name: f.ruleId,
      shortDescription: { text: f.message },
      fullDescription: { text: `${f.message}${f.remediation ? ` ${f.remediation}` : ""}` },
      defaultConfiguration: { level: f.level },
    });
  }

  const results: SarifResult[] = findings.map((f) => ({
    ruleId: f.ruleId,
    level: f.level,
    message: { text: f.message },
    locations: input.target
      ? [
          {
            physicalLocation: {
              artifactLocation: { uri: `https://${input.target.replace(/^\[?[^\]]*\]?:\d+$/, (m) => m.split(":")[0])}` },
              region: { startLine: 1, startColumn: 1 },
            },
          },
        ]
      : undefined,
  }));

  const sarif = {
    $schema: "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "PQCScanX",
            informationUri: "https://pqcscanx.io",
            rules: Array.from(rulesById.values()),
          },
        },
        results,
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}
