import { NextResponse } from "next/server";
import { scan } from "@/lib/scan";
import { assess } from "@/lib/assess";
import {
  listMonitors,
  detectChange,
  updateMonitorResult,
  sendWebhook,
  type Alert,
} from "@/lib/monitor";

export const maxDuration = 300;

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? "";

export async function GET(request: Request) {
  // Allow manual invocation with a secret for testing.
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return runScheduledScans();
}

export async function POST(request: Request) {
  // Cloudflare cron triggers send an empty POST body.
  const auth = request.headers.get("Authorization") ?? "";
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? ""}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return runScheduledScans();
}

async function runScheduledScans() {
  const monitors = (await listMonitors()).filter((m) => m.active);
  const alerts: Alert[] = [];

  for (const monitor of monitors) {
    try {
      const result = await scan(monitor.target);
      const assessment = assess(result);
      const change = detectChange(monitor, assessment.grade, assessment.score, result.handshake.group);

      if (change.changed) {
        alerts.push({
          monitorId: monitor.id,
          target: monitor.target,
          previousGrade: monitor.lastGrade ?? "—",
          currentGrade: assessment.grade,
          previousScore: monitor.lastScore,
          currentScore: assessment.score,
          reason: change.reason,
          sentAt: new Date().toISOString(),
        });

        if (monitor.webhookUrl) {
          await sendWebhook(
            monitor.webhookUrl,
            {
              event: "pq.posture.changed",
              monitorId: monitor.id,
              target: monitor.target,
              previousGrade: monitor.lastGrade,
              currentGrade: assessment.grade,
              previousScore: monitor.lastScore,
              currentScore: assessment.score,
              reason: change.reason,
              timestamp: new Date().toISOString(),
            },
            WEBHOOK_SECRET
          );
        }
      }

      await updateMonitorResult(monitor.id, assessment.grade, assessment.score, result.handshake.group);
    } catch (err) {
      console.error(`Monitor ${monitor.id} scan failed:`, err);
    }
  }

  return NextResponse.json({ ok: true, scanned: monitors.length, alerts: alerts.length });
}
