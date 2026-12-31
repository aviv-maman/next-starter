"use client";
import type { ReactElement } from "react";
import { usePathname } from "next/navigation";
import type { AbstractIntlMessages } from "next-intl";
import { getLocaleFromPathname, LOCALE_DIRECTIONS, type Locale } from "@/i18n/locales";
import en from "../../messages/en-shared.json";
import { RetryPanel } from "./retry-panel";

// The root layout and its translation provider may have failed.
const ERROR_MESSAGES = { en } satisfies Record<Locale, AbstractIntlMessages>;

type GlobalErrorPageProps = Readonly<{ retry: () => void }>;

export default function GlobalErrorPage({ retry }: GlobalErrorPageProps): ReactElement {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);
  const { Common, Errors } = ERROR_MESSAGES[locale];

  return (
    <html dir={LOCALE_DIRECTIONS[locale]} lang={locale}>
      <head>
        <title>{`${Errors.failed} · ${Common.appName}`}</title>
      </head>
      <body>
        <RetryPanel heading={Errors.failed} label={Errors.retry} onRetry={retry} />
      </body>
    </html>
  );
}
