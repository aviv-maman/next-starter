import type { ReactElement, ReactNode } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";

export const metadata: Metadata = { title: "Next.js starter" };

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
