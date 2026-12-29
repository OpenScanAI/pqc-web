"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_COOKIE } from "@/i18n/config";

const NAMES: Record<string, string> = { en: "English", de: "Deutsch", ar: "العربية" };

export default function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("common");
  return (
    <select
      aria-label={t("language")}
      value={locale}
      onChange={(e) => {
        document.cookie = `${LOCALE_COOKIE}=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
      className="rounded-full border border-[var(--border)] bg-transparent px-2 py-1.5 text-sm"
    >
      {LOCALES.map((l) => (
        <option key={l} value={l} className="text-black">{NAMES[l]}</option>
      ))}
    </select>
  );
}
