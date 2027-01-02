"use client";
import type { ReactElement } from "react";
import { useTranslations } from "next-intl";
import { RetryPanel } from "../retry-panel";

type ErrorPageProps = Readonly<{ error: unknown; retry: () => void }>;

export default function ErrorPage({ retry }: ErrorPageProps): ReactElement {
  const t = useTranslations("Errors");

  return <RetryPanel heading={t("failed")} label={t("retry")} onRetry={retry} />;
}
