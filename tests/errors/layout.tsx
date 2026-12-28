import type { ReactElement, ReactNode } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../messages/en.json";

export const metadata: Metadata = { title: messages.Common.appName };

type LayoutProps = Readonly<{ children: ReactNode }>;

export default async function Layout({ children }: LayoutProps): Promise<ReactElement> {
  if ((await cookies()).get("failure")?.value === "layout") throw new Error("Synthetic failure");

  return (
    <html lang="en">
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
