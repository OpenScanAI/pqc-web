import { toJson } from "./json";
import { toCsv } from "./csv";
import { toSarif } from "./sarif";
import { toHtml } from "./html";
import type { ExportInput } from "./codes";

export type { ExportInput } from "./codes";
export { findingsFromAssessment, codeForFinding, type Finding } from "./codes";

export type ExportFormat = "json" | "csv" | "sarif" | "html";

export const EXPORT_FORMATS: ExportFormat[] = ["json", "csv", "sarif", "html"];

export function mimeType(format: ExportFormat): string {
  switch (format) {
    case "json":
      return "application/json";
    case "csv":
      return "text/csv";
    case "sarif":
      return "application/sarif+json";
    case "html":
      return "text/html";
  }
}

export function fileExtension(format: ExportFormat): string {
  return format === "sarif" ? "sarif" : format;
}

export function buildExport(format: ExportFormat, input: ExportInput): string {
  switch (format) {
    case "json":
      return toJson(input);
    case "csv":
      return toCsv(input);
    case "sarif":
      return toSarif(input);
    case "html":
      return toHtml(input);
  }
}

export function isExportFormat(value: string): value is ExportFormat {
  return EXPORT_FORMATS.includes(value as ExportFormat);
}
