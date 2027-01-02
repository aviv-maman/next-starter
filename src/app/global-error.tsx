"use client";
import type { ReactElement } from "react";
import { usePathname } from "next/navigation";
import type { AbstractIntlMessages } from "next-intl";
import { getLocaleFromPathname, LOCALE_DIRECTIONS, type Locale } from "@/i18n/locales";
import { getRecoveryMessages } from "@/i18n/recovery-messages";
import en from "../../messages/en-shared.json";
import he from "../../messages/he-shared.json";
import { RetryPanel } from "./retry-panel";

// The root layout and its translation provider may have failed.
const ERROR_MESSAGES = { en, he } satisfies Record<Locale, AbstractIntlMessages>;

type GlobalErrorPageProps = Readonly<{ error: unknown; retry: () => void }>;

export default function GlobalErrorPage({ retry }: GlobalErrorPageProps): ReactElement {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);
  const messages = ERROR_MESSAGES[locale];
  const { failed, retry: retryLabel } = getRecoveryMessages(messages);

  return (
    <html dir={LOCALE_DIRECTIONS[locale]} lang={locale}>
      <head>
        <title>{`${failed} · ${messages.Common.appName}`}</title>
      </head>
      <body>
        <RetryPanel heading={failed} label={retryLabel} onRetry={retry} />
      </body>
    </html>
  );
}
