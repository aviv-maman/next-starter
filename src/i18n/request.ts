import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";
import { type AbstractIntlMessages, type Formats, hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, LOCALES, type Locale, URL_LOCALE_HEADER } from "./locales";

type MessageModule = Readonly<{ default: AbstractIntlMessages }>;

const MESSAGE_LOADERS: Record<Locale, () => Promise<[MessageModule, MessageModule]>> = {
  en: () =>
    Promise.all([import("../../messages/en-shared.json"), import("../../messages/en.json")]),
};

export const FORMATS = {
  dateTime: {
    utcTimestamp: { dateStyle: "medium", timeStyle: "long", timeZone: "UTC" },
  },
} satisfies Formats;

export function getFormLocale(form: FormData): Locale {
  const locale = form instanceof FormData ? form.get("locale") : null;

  return hasLocale(LOCALES, locale) ? locale : DEFAULT_LOCALE;
}

export default getRequestConfig(async ({ locale: localeOverride }) => {
  // Server Actions and Route Handlers pass the locale explicitly.
  // Only the global 404 needs the URL language forwarded by Proxy.
  const locale =
    localeOverride ??
    (await rootParams.locale()) ??
    (await headers()).get(URL_LOCALE_HEADER) ??
    DEFAULT_LOCALE;
  if (!hasLocale(LOCALES, locale)) notFound();

  const [shared, pages] = await MESSAGE_LOADERS[locale]();

  return { formats: FORMATS, locale, messages: { ...shared.default, ...pages.default } };
});
