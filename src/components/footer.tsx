import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border)]">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-6 py-10 text-sm text-[var(--text-muted)] md:flex-row md:items-center md:justify-between">
        <p className="font-mono">PQCScan<span className="text-[var(--accent)]">X</span></p>
        <p>Public HTTPS handshake only. Not a full cryptography audit.</p>
        <a
          href="https://github.com/OpenScanAI/pqc-web"
          target="_blank"
          rel="noopener noreferrer"
          className="transition hover:text-[var(--text)]"
        >
          OpenScanAI/pqc-web
        </a>
      </div>
    </footer>
  );
}
