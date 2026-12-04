export type Severity = "bad" | "warn" | "good" | "muted";

/** Colour class for a TLS version probe result. Rejecting TLS 1.0/1.1 is good. */
export function severityOf(label: string, status: string): Severity {
  const legacy = label === "TLS 1.0" || label === "TLS 1.1";
  if (status === "accepted") return legacy ? "bad" : "good";
  if (status === "rejected") return legacy ? "good" : "bad";
  if (status === "unreachable") return "warn";
  return "muted";
}
