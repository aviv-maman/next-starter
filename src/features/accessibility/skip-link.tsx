import type { FC } from "react";
import { getTranslations } from "next-intl/server";

export const SkipLink: FC = async () => {
  const t = await getTranslations("Accessibility");

  // WebKit skips this link during keyboard navigation without an explicit tab index.
  return (
    <a href="#main" tabIndex={0}>
      {t("skip")}
    </a>
  );
};
