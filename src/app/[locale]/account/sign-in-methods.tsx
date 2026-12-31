import type { FC } from "react";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getEmailOtpLabels } from "@/features/auth/email-otp-labels";
import { getLinkedProviders, getSignInMethods, type Session } from "@/features/auth/session";

type SignInMethodsProps = Readonly<{
  error: string | string[] | undefined;
  session: Session;
}>;

export const SignInMethods: FC<SignInMethodsProps> = async ({ error, session }) => {
  const { user } = session;
  const [t, { providers, email }] = await Promise.all([getTranslations(), getSignInMethods()]);
  const linked =
    providers.length === 0
      ? new Set<string>()
      : await getLinkedProviders().catch((error: unknown) => {
          unstable_rethrow(error);
          process.stderr.write("Could not load sign-in methods.\n");

          return undefined;
        });
  const connected = providers.filter(({ id }) => linked?.has(id));
  const available = linked ? providers.filter(({ id }) => !linked.has(id)) : [];
  const hasMethod = connected.length > 0 || user.emailOtpEnabled;
  const choices = session.isFresh ? available : connected;
  const offerEmail = session.isFresh ? email && !user.emailOtpEnabled : user.emailOtpEnabled;
  const operation = session.isFresh ? "link" : "reauthenticate";
  const failure = session.isFresh ? t("Account.linkFailed") : t("Account.reauthFailed");
  let message = "";
  if (error === "email_does_not_match") message = t("Account.emailMismatch");
  else if (error === "SESSION_NOT_FRESH") message = t("Account.linkRequiresSignIn");
  else if (error === "reauthentication_failed") message = t("Account.reauthFailed");
  else if (error === "access_denied")
    message = session.isFresh ? t("Account.linkCancelled") : t("Home.cancelled");
  else if (error !== undefined) message = failure;

  return (
    <section aria-labelledby="sign-in-methods">
      <h2 id="sign-in-methods">{t("Account.methods")}</h2>
      {hasMethod ? (
        <ul>
          {user.emailOtpEnabled && <li>{t("EmailOtp.method")}</li>}
          {connected.map(({ id, name }) => (
            <li key={id}>{name}</li>
          ))}
        </ul>
      ) : (
        <p>{t("Account.methodsUnavailable")}</p>
      )}
      {hasMethod && (offerEmail || choices.length > 0) ? (
        <>
          <p>{session.isFresh ? t("Account.linkHint") : t("Account.reauthWarning")}</p>
          <AuthForm
            key={`${session.id}:${session.isFresh}`}
            email={
              offerEmail
                ? {
                    address: user.email,
                    labels: getEmailOtpLabels(t, operation),
                    stale: t("EmailOtp.stale"),
                  }
                : undefined
            }
            failure={failure}
            initialMessage={message}
            operation={operation}
            pendingLabel={t("Home.signingIn")}
            providers={choices.map(({ id, name }) => ({
              id,
              label: session.isFresh
                ? t("Account.connect", { provider: name })
                : t("Account.reauthenticate", { provider: name }),
            }))}
            rateLimited={t("Auth.rateLimited")}
            sessionId={session.id}
          />
        </>
      ) : (
        message && <p role="status">{message}</p>
      )}
    </section>
  );
};
