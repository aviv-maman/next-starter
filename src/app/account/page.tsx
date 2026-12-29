import type { ReactElement } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getAccountSession } from "@/features/auth/session";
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
  const [session, t, format, { sessions }] = await Promise.all([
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
        <dt>{t("Account.method")}</dt>
        <dd>GitHub</dd>
      </dl>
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
        <OtherSessions notice={sessions} session={session} />
      </section>
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={session.createdAt.getTime()}
        userId={user.id}
      />
    </main>
  );
}
