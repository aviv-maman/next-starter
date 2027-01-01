"use client";
import type { FC } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { useUrlHash } from "@/hooks/use-url-hash";
import { LANGUAGE_NAMES, LOCALE_DIRECTIONS, LOCALES } from "./locales";
import { getPathname } from "./navigation";

type LanguageSwitcherProps = Readonly<{ label: string }>;

export const LanguageSwitcher: FC<LanguageSwitcherProps> = ({ label }) => {
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hash = useUrlHash();

  // Route names are shared. Keep the concrete path, including encoded IDs.
  const localePrefix = getPathname({ href: "/", locale });
  // Unprefixed files and API 404s have no language segment to switch.
  if (pathname !== localePrefix && !pathname.startsWith(`${localePrefix}/`)) return null;
  const pathWithQueryAndHash =
    pathname.slice(localePrefix.length) + (searchParams.size ? `?${searchParams}` : "") + hash;

  return (
    <nav aria-label={label} translate="no">
      {LOCALES.map((language) =>
        language === locale ? (
          <strong
            key={language}
            aria-current="true"
            dir={LOCALE_DIRECTIONS[language]}
            lang={language}
          >
            {LANGUAGE_NAMES[language]}
          </strong>
        ) : (
          <a
            key={language}
            dir={LOCALE_DIRECTIONS[language]}
            href={getPathname({ href: "/", locale: language }) + pathWithQueryAndHash}
            hrefLang={language}
            lang={language}
            tabIndex={0}
          >
            {LANGUAGE_NAMES[language]}
          </a>
        ),
      )}
    </nav>
  );
};
