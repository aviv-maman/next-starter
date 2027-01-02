"use client";
import { type ReactElement, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import type { AbstractIntlMessages } from "next-intl";
import {
  applyDocumentPreferences,
  decodePreferences,
  readDocumentCookie,
} from "@/features/accessibility/browser-preferences";
import { DEFAULT_A11Y_PREFERENCES } from "@/features/accessibility/preferences";
import { getLocaleFromPathname, LOCALE_DIRECTIONS, type Locale } from "@/i18n/locales";
import { getRecoveryMessages } from "@/i18n/recovery-messages";
import en from "../../messages/en-shared.json";
import he from "../../messages/he-shared.json";
import { RetryPanel } from "./retry-panel";
import "@/features/accessibility/preferences.css";

// The root layout and its translation provider may have failed.
const ERROR_MESSAGES = { en, he } satisfies Record<Locale, AbstractIntlMessages>;

type GlobalErrorPageProps = Readonly<{ error: unknown; retry: () => void }>;

export default function GlobalErrorPage({ retry }: GlobalErrorPageProps): ReactElement {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname);
  const messages = ERROR_MESSAGES[locale];
  const labels = getRecoveryMessages(messages);

  useLayoutEffect(() => {
    // The normal provider is unavailable and the browser may block cookie access.
    let preferences = DEFAULT_A11Y_PREFERENCES;
    try {
      preferences = decodePreferences(readDocumentCookie());
    } catch {
      // Keep Retry usable with the default settings.
    }
    applyDocumentPreferences(preferences);
  }, []);

  return (
    <html dir={LOCALE_DIRECTIONS[locale]} lang={locale}>
      <head>
        <title>{`${labels.failed} · ${messages.Common.appName}`}</title>
      </head>
      <body>
        <RetryPanel labels={labels} onRetry={retry} />
      </body>
    </html>
  );
}
