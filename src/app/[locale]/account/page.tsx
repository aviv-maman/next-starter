import type { ReactElement } from "react";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getEmailOtpLabels } from "@/features/auth/email-otp-labels";
import { getAccountSession, getLinkedProviders, getSignInMethods } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";
import { getPathname, Link, redirect } from "@/i18n/navigation";
import { permissions } from "@/lib/permissions";
import { DisplayNameForm } from "./display-name-form";
import { OtherSessions } from "./other-sessions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");

  return { title: t("title") };
}

export default async function AccountPage({
  searchParams,
}: PageProps<"/[locale]/account">): Promise<ReactElement> {
  const [session, t, format, locale, { error, sessions }] = await Promise.all([
    getAccountSession(),
    getTranslations(),
    getFormatter(),
    getLocale(),
    searchParams,
  ]);
  if (session === undefined) {
    return (
      <main id="main" tabIndex={-1}>
        <h1>{t("Account.title")}</h1>
        <p>{t("Account.unavailable")}</p>
        {/* A fresh GET avoids resubmitting a failed native POST. */}
        <a href={getPathname({ href: "/account", locale })}>{t("Errors.retry")}</a>
      </main>
    );
  }
  if (!session) return redirect({ href: "/", locale });
  const { user } = session;
  const { providers, email } = await getSignInMethods();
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
    <main id="main" tabIndex={-1}>
      <h1>{t("Account.title")}</h1>
      {session.isAdmin && permissions.listUsers && (
        <Link href="/admin" prefetch={false}>
          {t("Admin.title")}
        </Link>
      )}
      <h2>{t("Account.profile")}</h2>
      <DisplayNameForm
        key={user.id}
        label={t("Account.name")}
        name={user.name}
        save={t("Account.save")}
        saving={t("Account.saving")}
        userId={user.id}
      />
      <dl style={{ overflowWrap: "anywhere" }}>
        <dt>{t("Account.email")}</dt>
        <dd>
          <bdi>{user.email}</bdi>
        </dd>
        <dt>{t("Account.userId")}</dt>
        <dd>
          <code>{user.id}</code>
        </dd>
      </dl>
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
      <section aria-labelledby="current-session">
        <h2 id="current-session">{t("Account.session")}</h2>
        <noscript>
          <p>{t("Account.javascript")}</p>
        </noscript>
        <dl>
          <dt>{t("Account.signedIn")}</dt>
          <dd>
            <time dateTime={session.createdAt.toISOString()}>
              {format.dateTime(session.createdAt, "utcTimestamp")}
            </time>
          </dd>
        </dl>
        <AuthForm
          failure={t("Account.failed")}
          label={t("Account.signOut")}
          operation="sign-out"
          pendingLabel={t("Account.signingOut")}
          rateLimited={t("Auth.rateLimited")}
        />
      </section>
      <section aria-labelledby="other-sessions">
        <h2 id="other-sessions">{t("Account.otherSessions")}</h2>
        <OtherSessions notice={sessions} session={session} />
      </section>
      <p>
        {session.isFresh ? (
          <Link href="/account/activity" prefetch={false}>
            {t("SecurityActivity.title")}
          </Link>
        ) : (
          <a href="#sign-in-methods">{t("SecurityActivity.recentSignIn")}</a>
        )}
      </p>
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={session.createdAt.getTime()}
        userId={user.id}
      />
    </main>
  );
}
