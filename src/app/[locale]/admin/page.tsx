import type { ReactElement } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getDirectory } from "@/features/admin/users";
import { SessionStatus } from "@/features/auth/session-status";
import { getPathname, Link } from "@/i18n/navigation";
import { permissions } from "@/lib/permissions";

export async function generateMetadata({
  searchParams,
}: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const [t] = await Promise.all([getTranslations("Admin"), searchParams.then(getDirectory)]);

  return { robots: { index: false }, title: t("title") };
}

export default async function AdminPage({
  searchParams,
}: PageProps<"/[locale]/admin">): Promise<ReactElement> {
  const [t, directory, locale] = await Promise.all([
    getTranslations(),
    searchParams.then(getDirectory),
    getLocale(),
  ]);
  const directoryPath = getPathname({ href: "/admin", locale });
  const { admin, filter, hasNext, users } = directory;
  const { page, search, status } = filter;

  return (
    <main id="main" style={{ overflowWrap: "anywhere" }} tabIndex={-1}>
      <h1>{t("Admin.title")}</h1>
      <Link href="/account">{t("Account.title")}</Link>
      <h2>{t("Admin.users")}</h2>
      <search>
        <form action={directoryPath} method="get">
          <label htmlFor="search">{t("Admin.search")}</label>{" "}
          <input
            autoCapitalize="none"
            autoComplete="off"
            defaultValue={search}
            dir="auto"
            id="search"
            maxLength={128}
            name="search"
            spellCheck={false}
            type="search"
          />{" "}
          <label htmlFor="status">{t("Admin.status")}</label>{" "}
          <select defaultValue={status} id="status" name="status">
            <option value="all">{t("Admin.all")}</option>
            <option value="active">{t("Admin.active")}</option>
            <option value="banned">{t("Admin.banned")}</option>
          </select>{" "}
          <button type="submit">{t("Admin.apply")}</button>{" "}
          {/* A document navigation also clears unsent edits on the unfiltered directory. */}
          <a href={directoryPath}>{t("Admin.clear")}</a>
        </form>
      </search>
      {users.length === 0 && <p>{t("Admin.empty")}</p>}
      <ul>
        {users.map((user) => {
          const identity = (
            <>
              <bdi>{user.name}</bdi> (<bdi>{user.email}</bdi>)
            </>
          );

          return (
            <li key={user.id}>
              {permissions.getUser ? (
                <Link
                  href={{ params: { userId: user.id }, pathname: "/admin/[userId]" }}
                  prefetch={false}
                >
                  {identity}
                </Link>
              ) : (
                identity
              )}{" "}
              {user.banned ? t("Admin.banned") : t("Admin.active")}
            </li>
          );
        })}
      </ul>
      {(page > 1 || hasNext) && (
        <nav aria-label={t("Admin.pages")}>
          {page > 1 && (
            <Link href={{ pathname: "/admin", query: { ...filter, page: page - 1 } }}>
              {t("Admin.previous")}
            </Link>
          )}{" "}
          {t("Admin.page", { page })}{" "}
          {hasNext && (
            <Link href={{ pathname: "/admin", query: { ...filter, page: page + 1 } }}>
              {t("Admin.next")}
            </Link>
          )}
        </nav>
      )}
      <SessionStatus
        failure={t("Auth.sessionError")}
        signedInAt={admin.createdAt.getTime()}
        userId={admin.user.id}
      />
    </main>
  );
}
