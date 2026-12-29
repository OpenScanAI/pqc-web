export const LOCALES = ["en", "de", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const RTL: readonly Locale[] = ["ar"];
export const LOCALE_COOKIE = "locale";
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);
