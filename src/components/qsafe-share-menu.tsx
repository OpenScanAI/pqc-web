"use client";

import { useEffect, useRef, useState } from "react";
import type { QsafeChain } from "@/lib/qsafe";
import { buildGlobalXShareUrl, GLOBAL_SHARE_MESSAGES, type GlobalShareMessageId } from "@/lib/qsafe-share";

interface QsafeResponse {
  ok: boolean;
  chains: QsafeChain[];
  error?: string;
}

export default function QsafeShareMenu() {
  const [open, setOpen] = useState(false);
  const [chains, setChains] = useState<QsafeChain[]>([]);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/qsafe")
      .then((res) => res.json())
      .then((d: QsafeResponse) => {
        if (d.ok) setChains(d.chains);
      })
      .catch(() => {
        // silently fail; the menu will fall back to generic copy-link only
      });
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  const siteUrl = typeof window !== "undefined" ? window.location.href : "https://pq.openscan.ai/blockchains";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  function openIntent(messageId: GlobalShareMessageId) {
    const url = buildGlobalXShareUrl(messageId, chains, siteUrl);
    window.open(url, "_blank", "noopener,noreferrer");
    setOpen(false);
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
      >
        Post on X
        <span className="text-xs">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-lg">
          <p className="border-b border-[var(--border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-[var(--text-muted)]">
            Choose a post
          </p>
          {chains.length > 0 ? (
            GLOBAL_SHARE_MESSAGES.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => openIntent(msg.id)}
                className="w-full px-4 py-3 text-left text-sm text-[var(--text)] transition hover:bg-[var(--bg)]"
              >
                {msg.label}
              </button>
            ))
          ) : (
            <p className="px-4 py-3 text-xs text-[var(--text-muted)]">Loading rankings…</p>
          )}
          <button
            type="button"
            onClick={copyLink}
            className="w-full border-t border-[var(--border)] px-4 py-3 text-left text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--bg)]"
          >
            {copied ? "Copied!" : "Copy page link"}
          </button>
        </div>
      )}
    </div>
  );
}
