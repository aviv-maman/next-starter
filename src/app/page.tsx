import type { ReactElement } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getSession, getSignInProviders } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";

export default async function HomePage({ searchParams }: PageProps<"/">): Promise<ReactElement> {
  const [t, session, { error }] = await Promise.all([
    getTranslations(),
    getSession(),
    searchParams,
  ]);
  const invitations = process.env.REGISTRATION_MODE === "invitation";
  const unlinked = error === "account_not_linked";
  const providers = !session || unlinked ? await getSignInProviders() : [];
  let message = "";
  if (unlinked) message = t("Home.notLinked");
  else if (error === "email_not_verified") message = t("Home.unverified");
  else if (error === "access_denied") message = t("Home.cancelled");
  else if (error === "BANNED_USER") message = t("Home.banned");
  else if (error === "signup_disabled") message = t("Home.registrationDisabled");
  else if (invitations && error === "INVITATION_REQUIRED") message = t("Home.invitationRequired");
  else if (error !== undefined) message = t("Home.failed");

  return (
    <main>
      <h1>{t("Common.appName")}</h1>
      <p>{t.rich("Home.description", { code: (text) => <code>{text}</code> })}</p>
      {session && error !== undefined && !unlinked && <p role="status">{t("Home.switchFailed")}</p>}
      {session && (
        <Link href="/account" tabIndex={0}>
          {t("Account.title")}
        </Link>
      )}
      {providers.length > 0 && (
        <AuthForm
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
          providers={providers.map(({ id, name }) => ({
            id,
            label: t("Home.signIn", { provider: name }),
          }))}
          rateLimited={t("Auth.rateLimited")}
        />
      )}
      {providers.length > 0 && <noscript>{t("Auth.javascript")}</noscript>}
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={error === undefined ? undefined : session?.createdAt.getTime()}
        userId={session?.user.id}
      />
    </main>
  );
}
