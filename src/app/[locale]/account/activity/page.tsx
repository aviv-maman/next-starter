import type { ReactElement } from "react";
import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { listSecurityEvents } from "@/db/security-events";
import { getSession } from "@/features/auth/session";
import { SessionStatus } from "@/features/auth/session-status";
import { Link, redirect, redirectWithHash } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SecurityActivity");

  return { robots: { index: false }, title: t("title") };
}

export default async function SecurityActivityPage(): Promise<ReactElement> {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  if (!session) return redirect({ href: "/", locale });
  if (!session.isFresh) redirectWithHash({ href: "/account", locale }, "#sign-in-methods");

  const [t, format, events] = await Promise.all([
    getTranslations(),
    getFormatter(),
    listSecurityEvents(session.id).catch(() => {
      process.stderr.write("Could not load account security activity.\n");

      return undefined;
    }),
  ]);

  return (
    <main id="main" tabIndex={-1}>
      <h1>{t("SecurityActivity.title")}</h1>
      <Link href="/account">{t("Account.title")}</Link>
      {!events && <p>{t("SecurityActivity.unavailable")}</p>}
      {events?.length === 0 && <p>{t("SecurityActivity.empty")}</p>}
      {events && events.length > 0 && (
        <ol>
          {events.map(({ action, createdAt, id, provider }) => (
            <li key={id}>
              <time dateTime={createdAt.toISOString()}>
                {format.dateTime(createdAt, "utcTimestamp")}
              </time>{" "}
              {action === "signIn" || action === "link"
                ? t(`SecurityActivity.${action}`, { method: provider ?? t("EmailOtp.method") })
                : t(`SecurityActivity.${action}`)}
            </li>
          ))}
        </ol>
      )}
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={session.createdAt.getTime()}
        userId={session.user.id}
      />
    </main>
  );
}
