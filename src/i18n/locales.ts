export const LOCALES = ["en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE = "en" satisfies Locale;
export const URL_LOCALE_HEADER = "x-url-locale";

export const LOCALE_DIRECTIONS = {
  en: "ltr",
} as const satisfies Record<Locale, "ltr" | "rtl">;

export function getLocaleFromPathname(pathname: string | null): Locale {
  const prefix = pathname?.split("/", 2)[1];

  return LOCALES.find((locale) => locale === prefix) ?? DEFAULT_LOCALE;
}
