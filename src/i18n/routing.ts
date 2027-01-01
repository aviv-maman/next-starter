import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES } from "./locales";

export const ROUTING = defineRouting({
  alternateLinks: true,
  defaultLocale: DEFAULT_LOCALE,
  localeCookie: { maxAge: 31_536_000 },
  localeDetection: true,
  localePrefix: "always",
  locales: LOCALES,
  pathnames: {
    "/": "/",
    "/account": "/account",
    "/account/activity": "/account/activity",
    "/admin": "/admin",
    "/admin/[userId]": "/admin/[userId]",
  },
});
