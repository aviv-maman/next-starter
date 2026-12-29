import type { ReactElement } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { getSession } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";
import { permissions } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");

  return { title: t("title") };
}

export default async function AccountPage(): Promise<ReactElement> {
  const [session, t, format] = await Promise.all([getSession(), getTranslations(), getFormatter()]);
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
      <dl style={{ overflowWrap: "anywhere" }}>
        <dt>{t("Account.name")}</dt>
        <dd>
          <bdi>{user.name}</bdi>
        </dd>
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
      <h2>{t("Account.session")}</h2>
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
      <noscript>{t("Auth.javascript")}</noscript>
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={session.createdAt.getTime()}
        userId={user.id}
      />
    </main>
  );
}
