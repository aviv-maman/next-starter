import type { ReactElement } from "react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { BanFields } from "@/features/admin/ban-fields";
import { type Control, ModerationForms } from "@/features/admin/moderation-forms";
import { getAdminUser } from "@/features/admin/users";
import { SessionStatus } from "@/features/auth/session-status";
import { SessionTimes } from "@/features/auth/session-times";
import { Link } from "@/i18n/navigation";
import { canModerate, permissions } from "@/lib/permissions";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/[userId]">): Promise<Metadata> {
  const [t] = await Promise.all([
    getTranslations("Admin"),
    params.then(({ userId }) => getAdminUser(userId)),
  ]);

  return { robots: { index: false }, title: t("details") };
}

export default async function AdminUserPage({
  params,
}: PageProps<"/[locale]/admin/[userId]">): Promise<ReactElement> {
  const [t, format, data] = await Promise.all([
    getTranslations(),
    getFormatter(),
    params.then(({ userId }) => getAdminUser(userId)),
  ]);
  const { admin, profile, protectedAccount, sessions } = data;
  const time = (date: Date): ReactElement => (
    <time dateTime={date.toISOString()}>{format.dateTime(date, "utcTimestamp")}</time>
  );
  const controls: Control[] = [];
  if (canModerate("updateDisplayName")) {
    controls.push({
      confirm: t("Admin.confirmName"),
      fields: (
        <p>
          <input name="expectedName" type="hidden" value={profile.name} />
          <label htmlFor="name">{t("Account.name")}</label>{" "}
          <input
            aria-describedby="name-hint"
            autoComplete="off"
            defaultValue={profile.name}
            dir="auto"
            id="name"
            name="name"
            required
            type="text"
          />{" "}
          <span id="name-hint">{t("Account.invalidName")}</span>
        </p>
      ),
      label: t("Admin.updateName"),
      operation: "updateDisplayName",
      version: profile.name,
    });
  }
  const banOperation = profile.banned ? "editBan" : "ban";
  if (canModerate(banOperation)) {
    controls.push({
      confirm: profile.banned ? t("Admin.confirmEditBan") : t("Admin.confirmBan"),
      fields: (
        <>
          {profile.banned && <input name="banRevision" type="hidden" value={profile.banRevision} />}
          <BanFields
            durationLabel={profile.banned ? t("Admin.newDuration") : t("Admin.duration")}
            initialDuration={profile.banned ? "keep" : "1"}
            initialReason={profile.banned ? (profile.banReason ?? "") : ""}
            reasonLabel={t("Admin.reason")}
          >
            {profile.banned && <option value="keep">{t("Admin.keepExpiry")}</option>}
            {[1, 7, 30].map((days) => (
              <option key={days} value={days}>
                {t("Admin.days", { days })}
              </option>
            ))}
            <option value="permanent">{t("Admin.permanent")}</option>
          </BanFields>
        </>
      ),
      label: profile.banned ? t("Admin.editBan") : t("Admin.ban"),
      operation: banOperation,
      version: profile.banRevision,
    });
  }
  if (profile.banned && canModerate("unban")) {
    controls.push({
      confirm: t("Admin.confirmUnban"),
      fields: <input name="banRevision" type="hidden" value={profile.banRevision} />,
      label: t("Admin.unban"),
      operation: "unban",
      version: profile.banRevision,
    });
  }
  if (sessions.length > 0 && canModerate("revokeSession")) {
    controls.push({
      confirm: t("Admin.confirmRevoke"),
      fields: (
        <p>
          <label htmlFor="sessionId">{t("Admin.session")}</label>{" "}
          <select id="sessionId" name="sessionId" required>
            <option value="">{t("Admin.choose")}</option>
            {sessions.map((item, index) => (
              <option key={item.id} value={item.id}>
                {index + 1}
              </option>
            ))}
          </select>
        </p>
      ),
      label: t("Admin.revoke"),
      operation: "revokeSession",
    });
  }
  if (canModerate("revokeAll") && (!permissions.listSessions || sessions.length > 0)) {
    controls.push({
      confirm: t("Admin.confirmAll"),
      label: t("Admin.revokeAll"),
      operation: "revokeAll",
    });
  }

  return (
    <main id="main" style={{ overflowWrap: "anywhere" }} tabIndex={-1}>
      <h1>{t("Admin.details")}</h1>
      <Link href="/account">{t("Account.title")}</Link>{" "}
      {permissions.listUsers && <Link href="/admin">{t("Admin.title")}</Link>}
      <dl>
        <dt>{t("Account.name")}</dt>
        <dd>
          <bdi>{profile.name}</bdi>
        </dd>
        <dt>{t("Account.email")}</dt>
        <dd>
          <bdi>{profile.email}</bdi>
        </dd>
        <dt>{t("Account.userId")}</dt>
        <dd>
          <code dir="ltr">{profile.id}</code>
        </dd>
        <dt>{t("Admin.created")}</dt>
        <dd>{time(profile.createdAt)}</dd>
        <dt>{t("Admin.status")}</dt>
        <dd>{profile.banned ? t("Admin.banned") : t("Admin.active")}</dd>
        {profile.banned && (
          <>
            <dt>{t("Admin.reason")}</dt>
            <dd>
              <bdi>{profile.banReason}</bdi>
            </dd>
            <dt>{t("Admin.until")}</dt>
            <dd>{profile.banExpires ? time(profile.banExpires) : t("Admin.permanent")}</dd>
          </>
        )}
      </dl>
      {!admin.isFresh &&
        (permissions.listSessions || (!protectedAccount && controls.length > 0)) && (
          <p>
            <Link href={{ hash: "sign-in-methods", pathname: "/account" }} prefetch={false}>
              {t("Admin.recentSignIn")}
            </Link>
          </p>
        )}
      {permissions.listSessions && admin.isFresh && (
        <>
          <h2>{t("Admin.sessions")}</h2>
          {sessions.length === 0 ? (
            <p>{t("Admin.noSessions")}</p>
          ) : (
            <ol>
              {sessions.map((item) => (
                <li key={item.id}>
                  <SessionTimes createdAt={item.createdAt} expiresAt={item.expiresAt} />
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {protectedAccount ? (
        <p>{t("Admin.protected")}</p>
      ) : (
        admin.isFresh && (
          <ModerationForms
            key={`${profile.id}:${admin.id}`}
            controls={controls}
            currentId={admin.id}
            pendingLabel={t("Admin.pending")}
            userId={profile.id}
          />
        )
      )}
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={admin.createdAt.getTime()}
        userId={admin.user.id}
      />
    </main>
  );
}
