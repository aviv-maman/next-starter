import type { ReactElement, ReactNode } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { AccessibilityMenu } from "@/features/accessibility/accessibility-menu";
import {
  A11Y_COOKIE,
  getA11yAttributes,
  parseA11yPreferences,
} from "@/features/accessibility/preferences";
import { SkipLink } from "@/features/accessibility/skip-link";
import { LanguageSwitcher } from "@/i18n/language-switcher";
import { LOCALE_DIRECTIONS } from "@/i18n/locales";
import { Providers } from "../providers";
import "@/features/accessibility/preferences.css";
import "./header.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Common");
  const name = t("appName");

  return { title: { default: name, template: `%s · ${name}` } };
}

type RootLayoutProps = Readonly<{ children: ReactNode }>;

export default async function RootLayout({ children }: RootLayoutProps): Promise<ReactElement> {
  const [locale, { Accessibility, Errors }, t, cookieStore] = await Promise.all([
    getLocale(),
    getMessages(),
    getTranslations("Language"),
    cookies(),
  ]);
  const a11yPreferences = parseA11yPreferences(cookieStore.get(A11Y_COOKIE)?.value);

  return (
    <html dir={LOCALE_DIRECTIONS[locale]} lang={locale} {...getA11yAttributes(a11yPreferences)}>
      <body>
        <NextIntlClientProvider locale={locale} messages={{ Accessibility, Errors }}>
          <Providers initialA11yPreferences={a11yPreferences}>
            <header className="site-header">
              <SkipLink />
              <AccessibilityMenu />
              <LanguageSwitcher label={t("label")} locale={locale} />
            </header>
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
