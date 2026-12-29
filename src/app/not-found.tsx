import type { ReactElement } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();

  return { title: { absolute: `${t("NotFound.missing")} · ${t("Common.appName")}` } };
}

export default async function NotFoundPage(): Promise<ReactElement> {
  const t = await getTranslations("NotFound");

  return (
    <main>
      <h1>{t("missing")}</h1>
      <p>{t("missingDetail")}</p>
      {/* WebKit skips this link with Tab unless it explicitly participates in tab order. */}
      <Link href="/" tabIndex={0}>
        {t("back")}
      </Link>
    </main>
  );
}
