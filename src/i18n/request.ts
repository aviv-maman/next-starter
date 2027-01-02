import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { getIntlErrorHandlers } from "./error-handling";
import { FORMATS } from "./formats";
import { DEFAULT_LOCALE, LOCALES, type Locale, URL_LOCALE_HEADER } from "./locales";
import { getRecoveryMessages } from "./recovery-messages";

type Catalog = Record<string, Record<string, string>>;
type MessageModule = Readonly<{ default: Catalog }>;

const MESSAGE_LOADERS = {
  en: () =>
    Promise.all([import("../../messages/en-shared.json"), import("../../messages/en.json")]),
  he: () =>
    Promise.all([import("../../messages/he-shared.json"), import("../../messages/he.json")]),
} satisfies Record<Locale, () => Promise<[MessageModule, MessageModule]>>;

// Fill missing keys before formatting so arguments and rich text still work.
function applyFallback(messages: Catalog, fallback: readonly MessageModule[]): void {
  for (const { default: catalog } of fallback) {
    for (const [namespace, defaults] of Object.entries(catalog)) {
      messages[namespace] = { ...defaults, ...messages[namespace] };
    }
  }
}

export default getRequestConfig(async ({ locale: localeOverride }) => {
  // Only the global 404 needs the URL language forwarded by Proxy.
  const locale =
    localeOverride ??
    (await rootParams.locale()) ??
    (await headers()).get(URL_LOCALE_HEADER) ??
    DEFAULT_LOCALE;
  if (!hasLocale(LOCALES, locale)) notFound();

  const [[shared, pages], fallback] = await Promise.all([
    MESSAGE_LOADERS[locale](),
    locale === DEFAULT_LOCALE ? null : MESSAGE_LOADERS[DEFAULT_LOCALE](),
  ]);
  const messages: Catalog = { ...shared.default, ...pages.default };
  if (fallback) applyFallback(messages, fallback);

  const errors = getRecoveryMessages(messages);
  const { getMessageFallback, onError } = getIntlErrorHandlers(locale, errors.failed);
  messages.Errors = errors;

  return {
    formats: FORMATS,
    getMessageFallback,
    locale,
    messages,
    now: new Date(),
    onError,
    timeZone: "UTC",
  };
});
