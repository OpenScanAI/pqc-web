import type { ReactNode } from "react";
import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";

const NAV_ITEMS: { href: string; label: ReactNode }[] = [
  { href: "/dashboard", label: "Scanner" },
  {
    href: "/blockchains",
    label: (
      <>
        <span className="xl:hidden">Scorecard</span>
        <span className="hidden xl:inline">PQ Chain Scorecard</span>
      </>
    ),
  },
  { href: "/intelligence", label: "PQC Intelligence" },
  { href: "/algorithms", label: "Algorithms" },
  { href: "/roadmap", label: "Migration Roadmap" },
  { href: "/resources", label: "Resources" },
  { href: "/reports", label: "Reports" },
  { href: "/developers", label: "API" },
  { href: "/about", label: "About" },
];

export default function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <Link href="/" className="font-mono text-sm font-bold tracking-tight">
          PQCScan<span className="text-[var(--accent)]">X</span>
        </Link>
        <nav
          className="hidden flex-1 items-center justify-center gap-4 xl:gap-5 lg:flex"
          aria-label="Main"
        >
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
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/dashboard"
            className="btn-push rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            Run a scan
          </Link>
        </div>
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
