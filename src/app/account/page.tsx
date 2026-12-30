import type { ReactElement } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getMessages, getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getAccountSession, getLinkedProviders, getSignInMethods } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";
import { permissions } from "@/lib/permissions";
import { DisplayNameForm } from "./display-name-form";
import { OtherSessions } from "./other-sessions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");

  return { title: t("title") };
}

export default async function AccountPage({
  searchParams,
}: PageProps<"/account">): Promise<ReactElement> {
  const [session, t, format, { error, sessions }] = await Promise.all([
    getAccountSession(),
    getTranslations(),
    getFormatter(),
    searchParams,
  ]);
  if (session === undefined) {
    return (
      <main>
        <h1>{t("Account.title")}</h1>
        <p>{t("Account.unavailable")}</p>
        {/* A fresh GET avoids resubmitting a failed native POST. */}
        <a href="/account">{t("Errors.retry")}</a>
      </main>
    );
  }
  if (!session) redirect("/");
  const { user } = session;
  const { providers, email } = await getSignInMethods();
  const linked =
    providers.length === 0
      ? new Set<string>()
      : await getLinkedProviders().catch(() => {
          process.stderr.write("Could not load sign-in methods.\n");

          return undefined;
        });
  const connected = providers.filter(({ id }) => linked?.has(id));
  const available = linked ? providers.filter(({ id }) => !linked.has(id)) : [];
  const canConnectEmail = email && !user.emailOtpEnabled;
  const hasMethod = connected.length > 0 || user.emailOtpEnabled;
  const canLink = hasMethod && (canConnectEmail || available.length > 0);
  let linkError = "";
  if (error === "email_does_not_match") linkError = t("Account.emailMismatch");
  else if (error === "access_denied") linkError = t("Account.linkCancelled");
  else if (error !== undefined) linkError = t("Account.linkFailed");

  return (
    <main>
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
        {canLink && session.isFresh ? (
          <>
            <p>{t("Account.linkHint")}</p>
            <AuthForm
              key={session.id}
              email={
                canConnectEmail
                  ? { address: user.email, labels: (await getMessages()).EmailOtp }
                  : undefined
              }
              failure={t("Account.linkFailed")}
              initialMessage={linkError}
              operation="link"
              pendingLabel={t("Home.signingIn")}
              providers={available.map(({ id, name }) => ({
                id,
                label: t("Account.connect", { provider: name }),
              }))}
              rateLimited={t("Auth.rateLimited")}
              sessionId={session.id}
            />
          </>
        ) : (
          <>
            {canLink && (
              <p>
                <a href="#other-sessions">{t("Account.linkRequiresSignIn")}</a>
              </p>
            )}
            {linkError && <p role="status">{linkError}</p>}
          </>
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
              {format.dateTime(session.createdAt, {
                dateStyle: "medium",
                timeStyle: "long",
                timeZone: "UTC",
              })}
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
        <OtherSessions notice={sessions} providers={connected} session={session} />
      </section>
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={session.createdAt.getTime()}
        userId={user.id}
      />
    </main>
  );
}
