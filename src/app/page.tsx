import type { ReactElement } from "react";
import { getTranslations } from "next-intl/server";

export default async function HomePage(): Promise<ReactElement> {
  const t = await getTranslations();

  return (
    <main>
      <h1>{t("Common.appName")}</h1>
      <p>{t.rich("Home.description", { code: (text) => <code>{text}</code> })}</p>
    </main>
  );
}
