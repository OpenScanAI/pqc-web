import Link from "next/link";
import { getTranslations } from "next-intl/server";
import ThemeToggle from "@/components/theme-toggle";
import LocaleSwitcher from "@/components/locale-switcher";

const NAV_ITEMS = [
  { href: "/dashboard", key: "scanner" },
  { href: "/rpc-scanner", key: "rpc" },
  { href: "/blockchains", key: "chains" },
  { href: "/intelligence", key: "intel" },
  { href: "/algorithms", key: "algorithms" },
  { href: "/roadmap", key: "roadmap" },
  { href: "/resources", key: "resources" },
  { href: "/reports", key: "reports" },
  { href: "/developers", key: "api" },
  { href: "/about", key: "about" },
];

export default async function Nav() {
  const t = await getTranslations();
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <Link href="/" className="font-mono text-sm font-bold tracking-tight">
          PQCScan<span className="text-[var(--accent)]">X</span>
        </Link>
        <nav className="hidden items-center gap-5 lg:flex" aria-label={t("nav.main")}>
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[13px] text-[var(--text-muted)] transition hover:text-[var(--text)]"
            >
              {t(`nav.${item.key}`)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <LocaleSwitcher />
          <ThemeToggle />
          <Link
            href="/dashboard"
            className="btn-push rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            {t("common.runScan")}
          </Link>
        </div>
      </div>
      <nav
        className="flex gap-4 overflow-x-auto px-6 pb-3 lg:hidden"
        aria-label={t("nav.mainMobile")}
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap text-[13px] text-[var(--text-muted)]"
          >
            {t(`nav.${item.key}`)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
