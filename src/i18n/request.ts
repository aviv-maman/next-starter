import "server-only";
import { getRequestConfig } from "next-intl/server";
import pages from "../../messages/en.json";
import shared from "../../messages/en-shared.json";

const messages = { ...shared, ...pages };

declare module "next-intl" {
  interface AppConfig {
    Locale: "en";
    Messages: typeof messages;
  }
}

export default getRequestConfig(() => ({ locale: "en", messages }));
