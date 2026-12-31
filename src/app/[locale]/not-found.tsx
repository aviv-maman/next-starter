import type { ReactElement } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();

  return { title: { absolute: `${t("NotFound.missing")} · ${t("Common.appName")}` } };
}

export default async function NotFoundPage(): Promise<ReactElement> {
  // Next.js needs the request's CSP nonce when it renders the 404 scripts.
  await connection();
  const t = await getTranslations("NotFound");

  return (
    <main id="main" tabIndex={-1}>
      <h1>{t("missing")}</h1>
      <p>{t("missingDetail")}</p>
      {/* WebKit skips this link with Tab unless it explicitly participates in tab order. */}
      <Link href="/" prefetch={false} tabIndex={0}>
        {t("back")}
      </Link>
    </main>
  );
}
