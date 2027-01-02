"use client";
import type { FC, ReactNode } from "react";
import { NextIntlClientProvider, useLocale, useMessages } from "next-intl";
import { getIntlErrorHandlers } from "./error-handling";

type IntlErrorProviderProps = Readonly<{ children: ReactNode }>;

export const IntlErrorProvider: FC<IntlErrorProviderProps> = ({ children }) => {
  const locale = useLocale();
  const { Errors } = useMessages();
  const { getMessageFallback, onError } = getIntlErrorHandlers(locale, Errors.failed);

  return (
    <NextIntlClientProvider
      getMessageFallback={getMessageFallback}
      locale={locale}
      onError={onError}
    >
      {children}
    </NextIntlClientProvider>
  );
};
