import { findingsFromAssessment, type ExportInput } from "./codes";

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, "\"\"")}"`;
  }
  return value;
}

export function toCsv(input: ExportInput): string {
  const rows: string[][] = [];
  rows.push(["ruleId", "category", "level", "target", "scannedAt", "message", "remediation"]);

  for (const f of findingsFromAssessment(input.assessment)) {
    rows.push([
      f.ruleId,
      f.category,
      f.level,
      input.target ?? "",
      input.scannedAt ?? "",
      f.message,
      f.remediation ?? "",
    ]);
  }

  // Add one row per version probe so the CSV also covers raw measurements.
  for (const [label, v] of Object.entries(input.scan.versions)) {
    rows.push([
      "PQA000",
      "measurement",
      "none",
      input.target ?? "",
      input.scannedAt ?? "",
      `${label}: ${v.status}${v.detail ? ` (${v.detail})` : ""}`,
      "",
    ]);
  }

  return rows.map((row) => row.map(escapeCsv).join(",")).join("\n") + "\n";
}
