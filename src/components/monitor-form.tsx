"use client";

import { useState } from "react";

interface MonitorFormProps {
  target: string;
}

export default function MonitorForm({ target }: MonitorFormProps) {
  const [email, setEmail] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email && !webhookUrl) return;
    setStatus("submitting");
    try {
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, email: email || undefined, webhookUrl: webhookUrl || undefined }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus("success");
        setMessage(`Monitor created: ${data.monitor.id}`);
        setEmail("");
        setWebhookUrl("");
      } else {
        throw new Error(data.error || "Failed to create monitor.");
      }
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Failed to create monitor.");
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-8">
      <h2 className="mb-4 text-xl font-semibold tracking-[-0.01em]">Monitor this host</h2>
      <p className="mb-4 text-sm text-[var(--text-muted)]">
        Get alerted when {target} drops grade or loses hybrid key exchange.
      </p>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (optional)"
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 py-3 text-sm text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          type="url"
          value={webhookUrl}
          onChange={(e) => setWebhookUrl(e.target.value)}
          placeholder="Webhook URL (optional)"
          className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-5 py-3 text-sm text-[var(--text)] placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "submitting" || (!email && !webhookUrl)}
          className="btn-push rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--accent-ink)] transition hover:opacity-85 disabled:opacity-60"
        >
          {status === "submitting" ? "Saving..." : "Monitor"}
        </button>
      </form>
      {message && (
        <p className={`mt-4 text-sm ${status === "success" ? "text-emerald-400" : "text-red-400"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
