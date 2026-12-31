import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Locale } from "next-intl";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { type Directory, findUser, listUsers, type UserProfile } from "@/db/admin";
import { type ActiveSession, listActiveSessions } from "@/db/sessions";
import { getSession, type Session } from "@/features/auth/session";
import { redirect } from "@/i18n/navigation";
import { permissions } from "@/lib/permissions";

const filters = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  search: z.string().trim().max(128).default(""),
  status: z.enum(["all", "active", "banned"]).default("all"),
});

export const userId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);

export async function requireAdmin(locale?: Locale): Promise<Session> {
  const admin = await getSession();
  if (!admin) return redirect({ href: "/", locale: locale ?? (await getLocale()) });
  if (!admin.isAdmin) notFound();

  return admin;
}

// Share the result of each lookup, including notFound(), with generateMetadata.
export const getDirectory = cache(async function getDirectory(
  query: Record<string, string | string[] | undefined>,
): Promise<Directory & { admin: Session; filter: z.infer<typeof filters> }> {
  const admin = await requireAdmin();
  const parsed = filters.safeParse(query);
  if (!permissions.listUsers || !parsed.success) notFound();
  const directory = await listUsers(parsed.data);

  return { ...directory, admin, filter: parsed.data };
});

export const getAdminUser = cache(async function getAdminUser(id: string): Promise<{
  admin: Session;
  protectedAccount: boolean;
  profile: UserProfile;
  sessions: ActiveSession[];
}> {
  const admin = await requireAdmin();
  if (!permissions.getUser || !userId.safeParse(id).success) notFound();
  const { isAdmin } = await import("@/lib/auth");
  const [profile, sessions] = await Promise.all([
    findUser(id),
    permissions.listSessions && admin.isFresh ? listActiveSessions(id) : [],
  ]);
  if (!profile) notFound();

  return { admin, profile, protectedAccount: isAdmin(id), sessions };
});
