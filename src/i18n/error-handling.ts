import { type IntlConfig, IntlErrorCode, type Locale } from "next-intl";

export function getIntlErrorHandlers(
  locale: Locale,
  fallback: string,
): Required<Pick<IntlConfig, "getMessageFallback" | "onError">> {
  return {
    getMessageFallback({ namespace, key }): string {
      if (process.env.NODE_ENV === "development") {
        return namespace ? `${namespace}.${key}` : key;
      }

      return fallback;
    },
    onError(error): void {
      // The original error can include message text and interpolation values.
      const diagnostic = `[next-intl] ${locale} ${error.code}`;
      if (error.code === IntlErrorCode.MISSING_MESSAGE) console.warn(diagnostic);
      else console.error(diagnostic);
    },
  };
}
