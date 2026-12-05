import type { ExportInput } from "./codes";

export function toJson(input: ExportInput): string {
  return JSON.stringify(
    {
      id: input.id,
      target: input.target,
      scannedAt: input.scannedAt,
      scan: input.scan,
      assessment: input.assessment,
      previous: input.previous,
    },
    null,
    2
  );
}
