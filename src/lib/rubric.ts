// Transparent scoring rubric for TLS posture assessments.
// Each check contributes points; caps limit the grade when a critical check
// fails. The rubric is designed so the grade letters stay stable with the
// previous fixed-score logic while exposing how the score is built.

import type { ScanResult } from "./scan";
import { isPq } from "./scan";

export interface RubricCheck {
  id: string;
  label: string;
  max: number;
}

export interface RubricBreakdownItem {
  check: string;
  points: number;
  max: number;
}

export interface RubricResult {
  score: number;
  grade: "A" | "B" | "C" | "UNKNOWN";
  level: "L0" | "L1" | "L2" | "L3" | "L4";
  label: string;
  summary: string;
  breakdown: RubricBreakdownItem[];
  caps: string[];
}

export const CHECKS: RubricCheck[] = [
  { id: "hybrid-default", label: "Hybrid PQ key exchange by default", max: 40 },
  { id: "tls13", label: "TLS 1.3 accepted", max: 25 },
  { id: "tls10-off", label: "TLS 1.0 rejected", max: 15 },
  { id: "tls11-off", label: "TLS 1.1 rejected", max: 15 },
  { id: "classical-fallback", label: "Classical X25519 fallback kept", max: 5 },
];

const CHECK_INDEX = new Map(CHECKS.map((c, i) => [c.id, i]));

interface CheckState {
  points: number;
  max: number;
}

function isMeasured(scan: ScanResult, id: string): boolean {
  const v = scan.versions;
  switch (id) {
    case "hybrid-default":
      return scan.handshake.measured !== false;
    case "tls13":
      return v["TLS 1.3"].status !== "unmeasured";
    case "tls10-off":
      return v["TLS 1.0"].status !== "unmeasured";
    case "tls11-off":
      return v["TLS 1.1"].status !== "unmeasured";
    case "classical-fallback":
      return scan.classicalOnly.measured !== false;
    default:
      return true;
  }
}

function checkStates(scan: ScanResult): CheckState[] {
  const v = scan.versions;
  const states: CheckState[] = CHECKS.map((c) => ({ points: 0, max: isMeasured(scan, c.id) ? c.max : 0 }));

  const defaultGroup = scan.handshake.group;
  const defaultPq = isPq(defaultGroup);
  const serverPq = scan.hybridOnly.ok || defaultPq;

  const hybridIdx = CHECK_INDEX.get("hybrid-default")!;
  if (isMeasured(scan, "hybrid-default")) {
    if (defaultPq) states[hybridIdx].points = 40;
    else if (serverPq) states[hybridIdx].points = 20;
  }

  const tls13Idx = CHECK_INDEX.get("tls13")!;
  if (isMeasured(scan, "tls13") && v["TLS 1.3"].status === "accepted") states[tls13Idx].points = 25;

  const tls10Idx = CHECK_INDEX.get("tls10-off")!;
  if (isMeasured(scan, "tls10-off") && v["TLS 1.0"].status === "rejected") states[tls10Idx].points = 15;

  const tls11Idx = CHECK_INDEX.get("tls11-off")!;
  if (isMeasured(scan, "tls11-off") && v["TLS 1.1"].status === "rejected") states[tls11Idx].points = 15;

  const classicalIdx = CHECK_INDEX.get("classical-fallback")!;
  if (isMeasured(scan, "classical-fallback") && scan.classicalOnly.ok) states[classicalIdx].points = 5;

  return states;
}

function computeCaps(scan: ScanResult): string[] {
  const caps: string[] = [];
  const v = scan.versions;
  const defaultPq = isPq(scan.handshake.group);
  const serverPq = scan.hybridOnly.ok || defaultPq;

  if (v["TLS 1.0"].status === "accepted") caps.push("TLS 1.0 is still accepted");
  if (v["TLS 1.1"].status === "accepted") caps.push("TLS 1.1 is still accepted");
  if (v["TLS 1.3"].status !== "accepted") caps.push("TLS 1.3 is not accepted");
  if (!serverPq) caps.push("No hybrid post-quantum key exchange");

  return caps;
}

function gradeCap(caps: string[]): "A" | "B" | "C" | null {
  // Any legacy protocol on or TLS 1.3 off caps at C.
  if (caps.some((c) => c.includes("TLS 1.0") || c.includes("TLS 1.1") || c.includes("TLS 1.3"))) return "C";
  // No PQ support caps at B.
  if (caps.some((c) => c.includes("hybrid"))) return "B";
  return null;
}

function levelOf(grade: "A" | "B" | "C" | "UNKNOWN"): RubricResult["level"] {
  switch (grade) {
    case "A":
      return "L4";
    case "B":
      return "L3";
    case "C":
      return "L2";
    case "UNKNOWN":
      return "L0";
  }
}

function labelOf(grade: "A" | "B" | "C" | "UNKNOWN"): string {
  switch (grade) {
    case "A":
      return "PQC Ready";
    case "B":
      return "Partially Ready";
    case "C":
      return "Not PQC Ready";
    case "UNKNOWN":
      return "Unreachable";
  }
}

export function scoreRubric(scan: ScanResult): RubricResult {
  const answered =
    Object.values(scan.versions).some((r) => r.status === "accepted" || r.status === "rejected") || scan.handshake.ok;

  if (scan.source !== "radar" && !answered) {
    return {
      score: 0,
      grade: "UNKNOWN",
      level: "L0",
      label: "Unreachable",
      summary: "The TLS endpoint did not respond to the probes.",
      breakdown: CHECKS.map((c) => ({ check: c.label, points: 0, max: 0 })),
      caps: [],
    };
  }

  const states = checkStates(scan);
  const rawScore = states.reduce((a, s) => a + s.points, 0);
  const maxScore = states.reduce((a, s) => a + s.max, 0);
  const caps = computeCaps(scan);
  const cap = gradeCap(caps);

  let grade: RubricResult["grade"];
  let summary: string;

  // For Radar-only scans the legacy/CERT data is unmeasured, so we grade on
  // the measured key exchange.
  if (scan.source === "radar") {
    const defaultPq = isPq(scan.handshake.group);
    grade = defaultPq ? "A" : "C";
    summary = defaultPq
      ? "The default handshake negotiated hybrid post-quantum key exchange. Legacy protocol support was not measured."
      : "The default handshake used classical key exchange only. Enable hybrid post-quantum key exchange.";
    return {
      score: rawScore,
      grade,
      level: levelOf(grade),
      label: labelOf(grade),
      summary,
      breakdown: states.map((s, i) => ({ check: CHECKS[i].label, points: s.points, max: s.max })),
      caps,
    };
  }

  if (cap === "C" || rawScore < 65) {
    grade = "C";
    summary = "Legacy protocols or classical-only key exchange detected. Migration work is needed.";
  } else if (cap === "B" || rawScore < 90) {
    grade = "B";
    summary = "Modern TLS is in place. Enable hybrid post-quantum key exchange to be fully ready.";
  } else {
    grade = "A";
    summary = "Hybrid post-quantum key exchange is the default and legacy protocols are off.";
  }

  return {
    score: rawScore,
    grade,
    level: levelOf(grade),
    label: labelOf(grade),
    summary,
    breakdown: states.map((s, i) => ({ check: CHECKS[i].label, points: s.points, max: s.max })),
    caps,
  };
}
