import { describe, it, expect } from "vitest";
import { detectChange, signWebhookPayload, type Monitor } from "@/lib/monitor";

function makeMonitor(overrides: Partial<Monitor> = {}): Monitor {
  return {
    id: "abc",
    target: "example.com:443",
    createdAt: "2026-01-01T00:00:00.000Z",
    active: true,
    ...overrides,
  };
}

describe("detectChange", () => {
  it("reports first measurement as changed", () => {
    const monitor = makeMonitor();
    const change = detectChange(monitor, "A", 100, "X25519MLKEM768");
    expect(change.changed).toBe(true);
    if (change.changed) expect(change.reason).toBe("first measurement");
  });

  it("reports grade change", () => {
    const monitor = makeMonitor({ lastGrade: "A", lastScore: 100, lastGroup: "X25519MLKEM768" });
    const change = detectChange(monitor, "B", 80, "X25519MLKEM768");
    expect(change.changed).toBe(true);
    if (change.changed) {
      expect(change.reason).toContain("A");
      expect(change.reason).toContain("B");
    }
  });

  it("reports score drop", () => {
    const monitor = makeMonitor({ lastGrade: "A", lastScore: 100, lastGroup: "X25519MLKEM768" });
    const change = detectChange(monitor, "A", 90, "X25519MLKEM768");
    expect(change.changed).toBe(true);
    if (change.changed) expect(change.reason).toContain("dropped");
  });

  it("reports loss of post-quantum key exchange", () => {
    const monitor = makeMonitor({ lastGrade: "A", lastScore: 100, lastGroup: "X25519MLKEM768" });
    const change = detectChange(monitor, "B", 100, "X25519");
    expect(change.changed).toBe(true);
    if (change.changed) expect(change.reason).toContain("post-quantum key exchange disappeared");
  });

  it("reports no change when stable", () => {
    const monitor = makeMonitor({ lastGrade: "A", lastScore: 100, lastGroup: "X25519MLKEM768" });
    const change = detectChange(monitor, "A", 100, "X25519MLKEM768");
    expect(change.changed).toBe(false);
  });
});

describe("signWebhookPayload", () => {
  it("produces a stable hex signature", () => {
    const sig1 = signWebhookPayload({ a: 1 }, "secret");
    const sig2 = signWebhookPayload({ a: 1 }, "secret");
    expect(sig1).toBe(sig2);
    expect(sig1).toMatch(/^[0-9a-f]{64}$/);
  });

  it("differs with a different secret", () => {
    const sig1 = signWebhookPayload({ a: 1 }, "secret-one");
    const sig2 = signWebhookPayload({ a: 1 }, "secret-two");
    expect(sig1).not.toBe(sig2);
  });
});
