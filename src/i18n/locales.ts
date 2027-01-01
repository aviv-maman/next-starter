export const LOCALES = ["en", "he"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE = "en" satisfies Locale;
export const AUTH_LOCALE_HEADER = "x-auth-locale";
export const URL_LOCALE_HEADER = "x-url-locale";

export const LANGUAGE_NAMES = {
  en: "English",
  he: "עברית",
} as const satisfies Record<Locale, string>;

export const LOCALE_DIRECTIONS = {
  en: "ltr",
  he: "rtl",
} as const satisfies Record<Locale, "ltr" | "rtl">;

export function getLocaleFromPathname(pathname: string | null): Locale {
  const prefix = pathname?.split("/", 2)[1];

  return LOCALES.find((locale) => locale === prefix) ?? DEFAULT_LOCALE;
}
