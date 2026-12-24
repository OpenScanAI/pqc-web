import type { ScanResult, VersionResult } from "./scan";
import type { Assessment } from "./assess";

export type ChangeKind = "changed" | "added" | "removed";

export interface Change {
  /** Human-readable path of the changed item. */
  path: string;
  before: string;
  after: string;
  kind: ChangeKind;
}

function present(value: string | undefined): string {
  return value?.trim() || "unknown";
}

function versionText(v: VersionResult | undefined): string {
  if (!v) return "unknown";
  return v.detail ? `${v.status} (${v.detail})` : v.status;
}

function pushScalar(
  changes: Change[],
  path: string,
  before: string | undefined,
  after: string | undefined
) {
  const b = present(before);
  const a = present(after);
  if (b !== a) {
    changes.push({ path, before: b, after: a, kind: "changed" });
  }
}

function pushBoolean(
  changes: Change[],
  path: string,
  before: boolean | undefined,
  after: boolean | undefined
) {
  const b = before === undefined ? "unknown" : before ? "yes" : "no";
  const a = after === undefined ? "unknown" : after ? "yes" : "no";
  if (b !== a) {
    changes.push({ path, before: b, after: a, kind: "changed" });
  }
}

function diffFindingList(
  changes: Change[],
  path: string,
  before: string[],
  after: string[]
) {
  const prevSet = new Set(before);
  const currSet = new Set(after);
  for (const item of after) {
    if (!prevSet.has(item)) {
      changes.push({ path, before: "", after: item, kind: "added" });
    }
  }
  for (const item of before) {
    if (!currSet.has(item)) {
      changes.push({ path, before: item, after: "", kind: "removed" });
    }
  }
}

export interface DiffInput {
  previous: { scan: ScanResult; assessment: Assessment };
  current: { scan: ScanResult; assessment: Assessment };
}

/** Stored scans keep the flat API payload: the scan fields plus `assessment`. */
export type StoredPayload = ScanResult & { assessment: Assessment };

export function diffStored(previous: StoredPayload, current: StoredPayload): Change[] {
  return diffScans({
    previous: { scan: previous, assessment: previous.assessment },
    current: { scan: current, assessment: current.assessment },
  });
}

export function diffScans(input: DiffInput): Change[] {
  const prev = input.previous.scan;
  const curr = input.current.scan;
  const changes: Change[] = [];

  // Protocol versions
  for (const label of ["TLS 1.0", "TLS 1.1", "TLS 1.2", "TLS 1.3"] as const) {
    const b = versionText(prev.versions[label]);
    const a = versionText(curr.versions[label]);
    if (b !== a) {
      changes.push({ path: `${label} status`, before: b, after: a, kind: "changed" });
    }
  }

  // Handshake details
  pushScalar(changes, "Default protocol", prev.handshake.protocol, curr.handshake.protocol);
  pushScalar(changes, "Default cipher suite", prev.handshake.cipher, curr.handshake.cipher);
  pushScalar(changes, "Default key exchange group", prev.handshake.group, curr.handshake.group);

  // Probe results
  pushBoolean(changes, "Classical-only probe accepted", prev.classicalOnly.ok, curr.classicalOnly.ok);
  pushBoolean(changes, "Hybrid-only probe accepted", prev.hybridOnly.ok, curr.hybridOnly.ok);

  // Key exchange groups
  for (const g of new Set([...Object.keys(prev.groups ?? {}), ...Object.keys(curr.groups ?? {})])) {
    pushBoolean(changes, `Group ${g} accepted`, prev.groups?.[g], curr.groups?.[g]);
  }

  // Certificate and edge
  pushScalar(changes, "Certificate signature", prev.certSig, curr.certSig);
  pushScalar(changes, "Certificate issuer", prev.issuer, curr.issuer);
  pushScalar(changes, "Certificate valid to", prev.validTo, curr.validTo);
  pushScalar(changes, "Edge", prev.edge, curr.edge);

  // Assessment findings
  const prevA = input.previous.assessment;
  const currA = input.current.assessment;
  diffFindingList(changes, "Drop finding", prevA.drop, currA.drop);
  diffFindingList(changes, "Upgrade finding", prevA.upgrade, currA.upgrade);
  diffFindingList(changes, "Later finding", prevA.later, currA.later);
  diffFindingList(changes, "Already-fine finding", prevA.fine, currA.fine);

  return changes;
}
