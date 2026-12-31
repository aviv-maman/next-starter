import type pages from "../../messages/en.json";
import type shared from "../../messages/en-shared.json";
import type { Locale } from "./locales";
import type { FORMATS } from "./request";

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof shared & typeof pages;
    Formats: typeof FORMATS;
  }
}
