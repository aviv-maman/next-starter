import type { FC } from "react";
import { getTranslations } from "next-intl/server";
import { listActiveSessions } from "@/db/sessions";
import type { Session } from "@/features/auth/session";
import { SessionTimes } from "@/features/auth/session-times";
import { type SessionControl, SessionForms } from "./session-forms";

type OtherSessionsProps = Readonly<{
  notice: string | string[] | undefined;
  session: Session;
}>;

export const OtherSessions: FC<OtherSessionsProps> = async ({ notice, session }) => {
  if (!session.isFresh) {
    const t = await getTranslations("Account");

    return <a href="#sign-in-methods">{t("recentSignIn")}</a>;
  }

  const [t, sessions] = await Promise.all([
    getTranslations("Account"),
    listActiveSessions(session.user.id).catch(() => {
      process.stderr.write("Could not load account sessions.\n");

      return undefined;
    }),
  ]);
  if (!sessions?.some((item) => item.id === session.id)) {
    return <p>{t("sessionsUnavailable")}</p>;
  }

  const controls: SessionControl[] = [];
  for (const item of sessions) {
    if (item.id === session.id) continue;
    controls.push({
      confirm: t("confirmSession"),
      label: t("signOutSession"),
      legend: <SessionTimes createdAt={item.createdAt} expiresAt={item.expiresAt} />,
      scope: "one",
      sessionId: item.id,
    });
  }
  if (controls.length > 0) {
    controls.push({
      confirm: t("confirmAll"),
      label: t("signOutAll"),
      legend: t("signOutAll"),
      scope: "all",
    });
  }

  // A bookmarked or reloaded URL cannot confirm that any particular session ended.
  let message = "";
  if (notice === "updated") {
    message = controls.length === 0 ? t("revokedAll") : t("sessionsUpdated");
  } else if (notice === "failed") message = t("revokeFailed");
  else if (notice === "unchanged") message = t("sessionGone");
  else if (notice === "invalid") message = t("invalidSession");

  return (
    <>
      {controls.length > 0 && <p>{t("nativeWarning")}</p>}
      <SessionForms
        key={session.id}
        controls={controls}
        currentId={session.id}
        empty={t("noOtherSessions")}
        initialMessage={message}
        pendingLabel={t("signingOut")}
      />
    </>
  );
};
