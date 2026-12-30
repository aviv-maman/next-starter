import type { FC, ReactElement } from "react";
import { getFormatter, getMessages, getTranslations } from "next-intl/server";
import { listActiveSessions } from "@/db/sessions";
import { AuthForm } from "@/features/auth/auth-form";
import type { Session, SignInProvider } from "@/features/auth/session";
import { type SessionControl, SessionForms } from "./session-forms";

type OtherSessionsProps = Readonly<{
  notice: string | string[] | undefined;
  providers: readonly SignInProvider[];
  session: Session;
}>;

export const OtherSessions: FC<OtherSessionsProps> = async ({ notice, providers, session }) => {
  const [t, format, sessions] = await Promise.all([
    getTranslations(),
    getFormatter(),
    session.isFresh
      ? listActiveSessions(session.user.id).catch(() => {
          process.stderr.write("Could not load account sessions.\n");

          return undefined;
        })
      : undefined,
  ]);
  if (!session.isFresh) {
    if (providers.length === 0 && !session.user.emailOtpEnabled)
      return <p>{t("Account.sessionsUnavailable")}</p>;

    return (
      <>
        <p>{t("Account.recentSignIn")}</p>
        <p>{t("Account.reauthWarning")}</p>
        <AuthForm
          key={session.id}
          email={
            session.user.emailOtpEnabled
              ? {
                  address: session.user.email,
                  banned: t("Home.banned"),
                  labels: (await getMessages()).EmailOtp,
                }
              : undefined
          }
          failure={t("Home.failed")}
          operation="sign-in"
          pendingLabel={t("Home.signingIn")}
          providers={providers.map(({ id, name }) => ({
            id,
            label: t("Account.reauthenticate", { provider: name }),
          }))}
          rateLimited={t("Auth.rateLimited")}
        />
      </>
    );
  }
  if (!sessions?.some((item) => item.id === session.id)) {
    return <p>{t("Account.sessionsUnavailable")}</p>;
  }

  const time = (date: Date): ReactElement => (
    <time dateTime={date.toISOString()}>
      {format.dateTime(date, { dateStyle: "medium", timeStyle: "long", timeZone: "UTC" })}
    </time>
  );
  const controls: SessionControl[] = [];
  for (const item of sessions) {
    if (item.id === session.id) continue;
    controls.push({
      confirm: t("Account.confirmSession"),
      label: t("Account.signOutSession"),
      legend: (
        <>
          {t("Account.signedIn")} {time(item.createdAt)}. {t("Account.expires")}{" "}
          {time(item.expiresAt)}.
        </>
      ),
      scope: "one",
      sessionId: item.id,
    });
  }
  if (controls.length > 0) {
    controls.push({
      confirm: t("Account.confirmAll"),
      label: t("Account.signOutAll"),
      legend: t("Account.signOutAll"),
      scope: "all",
    });
  }

  // A bookmarked or reloaded URL cannot confirm that any particular session ended.
  let message = "";
  if (notice === "updated") {
    message = controls.length === 0 ? t("Account.revokedAll") : t("Account.sessionsUpdated");
  } else if (notice === "failed") message = t("Account.revokeFailed");
  else if (notice === "unchanged") message = t("Account.sessionGone");
  else if (notice === "invalid") message = t("Account.invalidSession");

  return (
    <>
      {controls.length > 0 && <p>{t("Account.nativeWarning")}</p>}
      <SessionForms
        key={session.id}
        controls={controls}
        currentId={session.id}
        empty={t("Account.noOtherSessions")}
        initialMessage={message}
        pendingLabel={t("Account.signingOut")}
      />
    </>
  );
};
