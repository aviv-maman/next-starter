import type { ReactElement } from "react";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getEmailOtpLabels } from "@/features/auth/email-otp-labels";
import { getSession, getSignInMethods } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";
import { Link } from "@/i18n/navigation";

export default async function HomePage({
  searchParams,
}: PageProps<"/[locale]">): Promise<ReactElement> {
  const [t, session, { error }] = await Promise.all([
    getTranslations(),
    getSession(),
    searchParams,
  ]);
  const invitations = process.env.REGISTRATION_MODE === "invitation";
  const unlinked = error === "account_not_linked";
  const methods = !session || unlinked ? await getSignInMethods() : null;
  let message = "";
  if (unlinked) message = t("Home.notLinked");
  else if (error === "email_not_verified") message = t("Home.unverified");
  else if (error === "access_denied") message = t("Home.cancelled");
  else if (error === "BANNED_USER") message = t("Home.banned");
  else if (error === "signup_disabled") message = t("Home.registrationDisabled");
  else if (invitations && error === "INVITATION_REQUIRED") message = t("Home.invitationRequired");
  else if (error !== undefined) message = t("Home.failed");

  return (
    <main id="main" tabIndex={-1}>
      <h1>{t("Common.appName")}</h1>
      <p>{t.rich("Home.description", { code: (text) => <code dir="ltr">{text}</code> })}</p>
      {session && error !== undefined && !unlinked && <p role="status">{t("Home.switchFailed")}</p>}
      {session && (
        <Link href="/account" tabIndex={0}>
          {t("Account.title")}
        </Link>
      )}
      {methods?.email && methods.providers.length > 0 && <p>{t("EmailOtp.hint")}</p>}
      {methods && (
        <AuthForm
          email={
            methods.email
              ? {
                  different: t("EmailOtp.different"),
                  email: t("EmailOtp.email"),
                  invitation: t("EmailOtp.invitation"),
                  labels: getEmailOtpLabels(t, "sign-in"),
                }
              : undefined
          }
          failure={t("Home.failed")}
          initialMessage={message}
          invitation={
            invitations
              ? {
                  hint: t("Home.invitationHint"),
                  invalid: error === "INVITATION_REQUIRED",
                  label: t("Home.invitationCode"),
                }
              : undefined
          }
          operation="sign-in"
          pendingLabel={t("Home.signingIn")}
          providers={methods.providers.map(({ id, name }) => ({
            id,
            label: t("Home.signIn", { provider: name }),
          }))}
          rateLimited={t("Auth.rateLimited")}
        />
      )}
      {methods && <noscript>{t("Auth.javascript")}</noscript>}
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={error === undefined ? undefined : session?.createdAt.getTime()}
        userId={session?.user.id}
      />
    </main>
  );
}
