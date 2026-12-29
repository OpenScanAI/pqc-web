// Exhaustive check of assess() over every combination of the inputs it reads.
// assess() only looks at: the four version statuses, the default group (via
// isPq), hybridOnly.ok, classicalOnly.ok, source, certSig (rsa/ecdsa
// substring) and edge (text only). Enumerating all of them is a proof of each
// invariant for that input model, not a sample.
import { describe, it, expect } from "vitest";
import { assess, type Assessment } from "@/lib/assess";
import type { ScanResult, VersionResult } from "@/lib/scan";

const STATUSES: VersionResult["status"][] = ["accepted", "rejected", "unreachable", "unclear", "unmeasured"];
const GROUPS = [undefined, "X25519", "X25519MLKEM768", "secp256r1"];
const LABELS = ["TLS 1.0", "TLS 1.1", "TLS 1.2", "TLS 1.3"] as const;

interface Case { scan: ScanResult; a: Assessment }

function* allScans(): Generator<ScanResult> {
  for (const v10 of STATUSES) for (const v11 of STATUSES) for (const v12 of STATUSES) for (const v13 of STATUSES)
  for (const group of GROUPS) for (const hybrid of [false, true]) for (const classical of [false, true])
  for (const source of ["tls-probe", "radar"] as const) for (const certSig of ["", "sha256WithRSAEncryption", "ecdsa-with-SHA256"])
  for (const edge of ["unknown", "Cloudflare"]) {
    yield {
      target: "t.example:443",
      versions: { "TLS 1.0": { status: v10 }, "TLS 1.1": { status: v11 }, "TLS 1.2": { status: v12 }, "TLS 1.3": { status: v13 } },
      handshake: { ok: group !== undefined, group },
      classicalOnly: { ok: classical },
      hybridOnly: { ok: hybrid },
      certSig, issuer: "", validTo: "", edge, source,
    };
  }
}

const CASES: Case[] = [...allScans()].map((scan) => ({ scan, a: assess(scan) }));
const isPq = (g?: string) => !!g && /MLKEM|KYBER/i.test(g);
const st = (s: ScanResult, l: (typeof LABELS)[number]) => s.versions[l].status;
const rank: Record<string, number> = { UNKNOWN: -1, C: 0, B: 1, A: 2 };

function counterexample(pred: (c: Case) => boolean): Case | undefined {
  return CASES.find((c) => !pred(c));
}
function show(c?: Case) {
  if (!c) return undefined;
  const s = c.scan;
  return { versions: LABELS.map((l) => `${l}=${st(s, l)}`).join(" "), group: s.handshake.group, hybrid: s.hybridOnly.ok, source: s.source, grade: c.a.grade, upgrade: c.a.upgrade, drop: c.a.drop };
}
const holds = (pred: (c: Case) => boolean) => expect(show(counterexample(pred))).toBeUndefined();

describe(`assess() invariants, exhaustive over ${CASES.length} inputs`, () => {
  it("I1 A scores 100, UNKNOWN scores 0, every score is 0-100", () =>
    holds(({ a }) => (a.grade !== "A" || a.score === 100) && (a.grade !== "UNKNOWN" || a.score === 0) && a.score >= 0 && a.score <= 100));
  it("I1b breakdown points sum to the score and max sums to 100 (or 0 when unmeasured)", () =>
    holds(({ a }) => {
      const pts = a.breakdown.reduce((n, r) => n + r.points, 0);
      const max = a.breakdown.reduce((n, r) => n + r.max, 0);
      return pts === a.score && (a.grade === "UNKNOWN" ? max === 0 : max === 100);
    }));
  it("I1c score is monotonic: rejecting a legacy version or accepting TLS 1.3 never lowers it", () => {
    const base = CASES.filter(({ scan }) => scan.source === "tls-probe");
    const key = (s: ScanResult, o: Record<string, string>) =>
      JSON.stringify([LABELS.map((l) => o[l] ?? st(s, l)), s.handshake.group, s.hybridOnly.ok]);
    const byKey = new Map(base.map((c) => [key(c.scan, {}) + c.scan.certSig + c.scan.edge + c.scan.classicalOnly.ok, c]));
    for (const c of base) {
      for (const [l, good] of [["TLS 1.0", "rejected"], ["TLS 1.1", "rejected"], ["TLS 1.3", "accepted"]] as const) {
        if (st(c.scan, l) !== "accepted" && st(c.scan, l) !== "rejected") continue;
        if (st(c.scan, l) === good) continue;
        const better = byKey.get(key(c.scan, { [l]: good }) + c.scan.certSig + c.scan.edge + c.scan.classicalOnly.ok);
        if (better && better.a.grade !== "UNKNOWN" && c.a.grade !== "UNKNOWN") expect(better.a.score).toBeGreaterThanOrEqual(c.a.score);
      }
    }
  });

  it("I2 grade A implies the default handshake used a PQ group", () =>
    holds(({ scan, a }) => a.grade !== "A" || isPq(scan.handshake.group)));

  it("I3 on full probes, grade A implies TLS 1.3 on and TLS 1.0/1.1 rejected", () =>
    holds(({ scan, a }) => scan.source !== "tls-probe" || a.grade !== "A" ||
      (st(scan, "TLS 1.3") === "accepted" && st(scan, "TLS 1.0") === "rejected" && st(scan, "TLS 1.1") === "rejected")));

  it("I4 an unmeasured value never produces a finding about it", () =>
    holds(({ scan, a }) => LABELS.every((l) => st(scan, l) !== "unmeasured" ||
      ![...a.drop, ...a.upgrade].some((f) => f.includes(l)))));

  it("I5 an unreachable endpoint gets no remediation advice", () =>
    holds(({ a }) => a.grade !== "UNKNOWN" || (a.drop.length === 0 && a.upgrade.length === 0)));

  it("I6 a finding never contradicts the measured status", () =>
    holds(({ scan, a }) => LABELS.every((l) => {
      const s = st(scan, l);
      const all = [...a.drop, ...a.upgrade, ...a.fine];
      if (all.some((f) => f.startsWith(`${l} is still accepted`)) && s !== "accepted") return false;
      if (all.some((f) => f.startsWith(`${l} is rejected`)) && s !== "rejected") return false;
      if (all.some((f) => f.startsWith(`${l} is accepted`)) && s !== "accepted") return false;
      if (all.some((f) => f.startsWith(`${l} was not accepted`)) && s === "accepted") return false;
      return true;
    })));

  it("I7 the default handshake negotiating PQ is never graded below the server merely supporting PQ", () => {
    // Compare each case with default group = PQ against the same case with a
    // classical default group but a successful hybrid probe.
    const key = (s: ScanResult) => JSON.stringify([s.versions, s.classicalOnly, s.source, s.certSig, s.edge]);
    const supportOnly = new Map<string, number>();
    for (const c of CASES) if (c.scan.handshake.group === "X25519" && c.scan.hybridOnly.ok) supportOnly.set(key(c.scan), rank[c.a.grade]);
    holds((c) => c.scan.handshake.group !== "X25519MLKEM768" || rank[c.a.grade] >= (supportOnly.get(key(c.scan)) ?? -1));
  });

  it("I8 monotonic: rejecting a legacy protocol never lowers the grade", () => {
    const index = new Map<string, Assessment>();
    const key = (s: ScanResult) => JSON.stringify(s);
    for (const c of CASES) index.set(key(c.scan), c.a);
    holds((c) => (["TLS 1.0", "TLS 1.1"] as const).every((l) => {
      if (st(c.scan, l) !== "accepted") return true;
      const better = structuredClone(c.scan);
      better.versions[l] = { status: "rejected" };
      return rank[index.get(key(better))!.grade] >= rank[c.a.grade];
    }));
  });

  it("I9 monotonic: a successful hybrid probe never lowers the grade", () => {
    const index = new Map<string, Assessment>();
    for (const c of CASES) index.set(JSON.stringify(c.scan), c.a);
    holds((c) => {
      if (c.scan.hybridOnly.ok) return true;
      const better = structuredClone(c.scan);
      better.hybridOnly = { ok: true };
      return rank[index.get(JSON.stringify(better))!.grade] >= rank[c.a.grade];
    });
  });

  it("I10 Radar results grade on key exchange alone: PQ gives A, classical gives C", () =>
    holds(({ scan, a }) => scan.source !== "radar" || a.grade === (isPq(scan.handshake.group) ? "A" : "C")));
});
