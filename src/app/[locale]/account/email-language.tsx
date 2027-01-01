import type { FC } from "react";
import { getTranslations } from "next-intl/server";
import { getUserPreferences } from "@/db/user-preferences";
import { EmailLanguageForm } from "./email-language-form";

export const EmailLanguage: FC<Readonly<{ userId: string }>> = async ({ userId }) => {
  const [preferences, t] = await Promise.all([
    getUserPreferences(userId),
    getTranslations("Account"),
  ]);
  if (!preferences) return <p>{t("emailLanguageUnavailable")}</p>;

  return (
    <EmailLanguageForm
      key={userId}
      defaultLabel={t("emailLanguageDefault")}
      initialLocale={preferences.communicationLocale}
      label={t("emailLanguage")}
      save={t("emailLanguageSave")}
      saving={t("saving")}
      userId={userId}
    />
  );
};
