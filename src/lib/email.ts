import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import { getUserPreferences } from "../db/user-preferences.ts";
import { getEmailConfig } from "../env.ts";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locales.ts";

let transport: Transporter | undefined;

export async function sendEmailCode(
  to: string,
  otp: string,
  purpose: "signIn" | "connect" | "current" | "change",
  locale: Locale,
): Promise<void> {
  // The CLI loads auth in Node. Defer Next.js imports and SMTP work to the app.
  const { after } = await import("next/server");
  after(async () => {
    try {
      const { getTranslations } = await import("next-intl/server");
      const t = await getTranslations({ locale, namespace: "Email" });
      await sendEmail({
        subject: t(`${purpose}Subject`),
        text: t(`${purpose}Body`, { otp }),
        to,
      });
    } catch {
      process.stderr.write("Could not send an email code.\n");
    }
  });
}

export async function notifyAccountChange(
  { id, email }: Readonly<{ id: string; email: string }>,
  change: { type: "link"; provider?: string } | { type: "changeEmail" },
): Promise<void> {
  const addedAt = new Date();
  const deliver = async (): Promise<void> => {
    try {
      const [preferences, { getFormatter, getTranslations }] = await Promise.all([
        getUserPreferences(id),
        import("next-intl/server"),
      ]);
      const locale = preferences?.communicationLocale ?? DEFAULT_LOCALE;
      const [t, format] = await Promise.all([
        getTranslations({ locale }),
        getFormatter({ locale }),
      ]);
      await sendEmail({
        subject: t(change.type === "link" ? "Email.methodAddedSubject" : "Email.changedSubject", {
          app: t("Common.appName"),
        }),
        text:
          change.type === "link"
            ? t("Email.methodAddedBody", {
                method: change.provider ?? t("EmailOtp.method"),
                time: format.dateTime(addedAt, "utcTimestamp"),
              })
            : t("Email.changedBody", { time: format.dateTime(addedAt, "utcTimestamp") }),
        to: email,
      });
    } catch {
      process.stderr.write("Could not send an account security notification.\n");
    }
  };

  try {
    if (!getEmailConfig(process.env)) return;
    const { after } = await import("next/server");
    after(deliver);
  } catch {
    process.stderr.write("Could not schedule an account security notification.\n");
  }
}

export async function sendEmail({
  to,
  subject,
  text,
}: Readonly<{ to: string; subject: string; text: string }>): Promise<void> {
  if (!transport) {
    const config = getEmailConfig(process.env);
    if (!config) throw new Error("Email delivery is not configured.");
    const auth = config.SMTP_USER
      ? { pass: config.SMTP_PASSWORD, user: config.SMTP_USER }
      : undefined;
    transport = createTransport(
      {
        auth,
        disableFileAccess: true,
        disableUrlAccess: true,
        forceAuth: Boolean(auth),
        host: config.SMTP_HOST,
        maxRecipients: 1,
        port: config.SMTP_PORT,
        requireTLS: Boolean(auth),
        secure: config.SMTP_PORT === 465,
      },
      { from: config.EMAIL_FROM },
    );
  }

  try {
    await transport.sendMail({
      signal: AbortSignal.timeout(10_000),
      subject,
      text,
      to: { address: to },
    });
  } catch {
    // SMTP errors can contain recipient addresses and the provider's response.
    throw new Error("Could not confirm SMTP acceptance.");
  }
}
