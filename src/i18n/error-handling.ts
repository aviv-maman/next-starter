import { type IntlConfig, IntlErrorCode, type Locale } from "next-intl";

export function getIntlErrorHandlers(
  locale: Locale,
  fallback: string,
): Pick<IntlConfig, "getMessageFallback" | "onError"> {
  return {
    getMessageFallback: () => fallback,
    onError(error): void {
      // The original error can include message text and interpolation values.
      const diagnostic = `[next-intl] ${locale} ${error.code}`;
      if (error.code === IntlErrorCode.MISSING_MESSAGE) console.warn(diagnostic);
      else console.error(diagnostic);
    },
  };
}
