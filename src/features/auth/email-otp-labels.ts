import "server-only";
import type { createTranslator, Messages } from "next-intl";

export type EmailOtpLabels = Readonly<{
  banned: string;
  code: string;
  confirm: string;
  failed: string;
  pending: string;
  request: string;
  resend: string;
  sendFailed: string;
  sent: string;
}>;

export function getEmailOtpLabels(
  t: ReturnType<typeof createTranslator<Messages>>,
  operation: "sign-in" | "link" | "reauthenticate",
): EmailOtpLabels {
  const request =
    operation === "sign-in" ? "request" : operation === "link" ? "connect" : "reauthenticate";

  return {
    banned: t("Home.banned"),
    code: t("EmailOtp.code"),
    confirm: operation === "link" ? t("EmailOtp.verify") : t("EmailOtp.confirm"),
    failed: t("EmailOtp.failed"),
    pending: t("EmailOtp.pending"),
    request: t(`EmailOtp.${request}`),
    resend: t("EmailOtp.resend"),
    sendFailed: t("EmailOtp.sendFailed"),
    sent: t("EmailOtp.sent"),
  };
}
