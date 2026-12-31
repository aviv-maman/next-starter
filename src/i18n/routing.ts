import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES } from "./locales";

export const ROUTING = defineRouting({
  defaultLocale: DEFAULT_LOCALE,
  localeCookie: false,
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
