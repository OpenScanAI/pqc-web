import { NextResponse } from "next/server";

export const maxDuration = 60;

// AI Security Analyst. Optional feature: works only when OPENAI_API_KEY is set.
// The model receives ONLY verified scan findings and is instructed not to
// invent findings, algorithm support, risk scores or remediation evidence.
const SYSTEM_PROMPT = `You are a cryptography analyst assisting with TLS post-quantum readiness assessments.

Rules you must follow:
- Interpret only the scan findings provided in the user message.
- Never invent findings, algorithm support, risk scores, or remediation evidence.
- When something is outside the provided data, say so plainly instead of guessing.
- Keep answers concise and practical. Use plain language, avoid jargon where possible.
- Structure answers as: What this means, Why it matters, What to do next.`;

interface ExplainRequest {
  mode: "explain" | "executive" | "question";
  question?: string;
  scan?: unknown;
  previous?: unknown;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    enabled: Boolean(process.env.OPENAI_API_KEY),
  });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        enabled: false,
        error: "AI analyst is not configured on this deployment. Set OPENAI_API_KEY to enable it.",
      },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => null)) as ExplainRequest | null;
  if (!body?.scan) {
    return NextResponse.json({ ok: false, error: "Scan findings are required." }, { status: 400 });
  }

  const mode = body.mode ?? "explain";
  let task: string;
  if (mode === "executive") {
    task = "Write a short executive summary of this assessment for a non-technical audience.";
  } else if (mode === "question" && body.question) {
    task = `Answer this question using only the findings below: ${body.question}`;
  } else {
    task = "Explain these findings, why they matter, and the practical next steps.";
  }

  const userContent = `${task}

Verified scan findings (JSON):
${JSON.stringify(body.scan, null, 2)}${
    body.previous
      ? `\n\nPrevious scan of the same target (JSON):\n${JSON.stringify(body.previous, null, 2)}`
      : ""
  }`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        max_tokens: 900,
        temperature: 0.2,
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: "AI service returned an error. Try again later." },
        { status: 502 }
      );
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return NextResponse.json({ ok: false, error: "AI service returned an empty response." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, enabled: true, analysis: text });
  } catch {
    return NextResponse.json(
      { ok: false, error: "AI service request timed out or failed." },
      { status: 502 }
    );
  }
}
