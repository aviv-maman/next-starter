import type pages from "../../messages/en.json";
import type shared from "../../messages/en-shared.json";
import type { FORMATS } from "./formats";
import type { Locale } from "./locales";

declare module "next-intl" {
  interface AppConfig {
    Formats: typeof FORMATS;
    Locale: Locale;
    Messages: typeof shared & typeof pages;
  }
}
