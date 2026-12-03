import Link from "next/link";

const NAV_ITEMS = [
  { href: "/#scanner", label: "Scanner" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/intelligence", label: "PQC Intelligence" },
  { href: "/algorithms", label: "Algorithms" },
  { href: "/roadmap", label: "Migration Roadmap" },
  { href: "/resources", label: "Resources" },
  { href: "/reports", label: "Reports" },
  { href: "/developers", label: "API & MCP" },
  { href: "/about", label: "About" },
];

export default function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[rgba(10,10,12,0.85)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <Link href="/" className="font-mono text-sm font-bold tracking-tight">
          PQCScan<span className="text-[var(--accent)]">X</span>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[13px] text-[var(--text-muted)] transition hover:text-[var(--text)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/#scanner"
          className="btn-push rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
        >
          Run a scan
        </Link>
      </div>
      <nav
        className="flex gap-4 overflow-x-auto px-6 pb-3 lg:hidden"
        aria-label="Main mobile"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap text-[13px] text-[var(--text-muted)]"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
