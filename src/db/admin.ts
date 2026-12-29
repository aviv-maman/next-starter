import "server-only";
import { and, desc, eq, gt, gte, ilike, not, or, type SQL, sql } from "drizzle-orm";
import { getDb } from "./client.ts";
import { session, user } from "./schema/auth.ts";

const pageSize = 20;
const summary = { email: user.email, id: user.id, name: user.name };
type UserSummary = Pick<typeof user.$inferSelect, "email" | "id" | "name"> & { banned: boolean };
export type UserProfile = UserSummary &
  Pick<typeof user.$inferSelect, "createdAt" | "banExpires" | "banReason" | "banRevision">;
export type ActiveSession = Pick<typeof session.$inferSelect, "id" | "createdAt" | "expiresAt">;
export type Directory = { users: UserSummary[]; hasNext: boolean };
type UserFilter = Readonly<{ page: number; search: string; status: "all" | "active" | "banned" }>;

// Better Auth 1.7 clears a ban only when banExpires is strictly before application time.
function activeBan(): SQL<boolean> {
  return sql<boolean>`(${user.banned} IS TRUE AND
    (${user.banExpires} IS NULL OR ${gte(user.banExpires, new Date())}))`;
}

export async function listUsers({ page, search, status }: UserFilter): Promise<Directory> {
  const banned = activeBan();
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await getDb()
    .select({ ...summary, banned })
    .from(user)
    .where(
      and(
        search ? or(ilike(user.name, pattern), ilike(user.email, pattern)) : undefined,
        status === "all" ? undefined : status === "banned" ? banned : not(banned),
      ),
    )
    .orderBy(user.name, user.id)
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return { hasNext: rows.length > pageSize, users: rows.slice(0, pageSize) };
}

export async function findUser(id: string): Promise<UserProfile | undefined> {
  const [profile] = await getDb()
    .select({
      ...summary,
      banExpires: user.banExpires,
      banned: activeBan(),
      banReason: user.banReason,
      banRevision: user.banRevision,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(eq(user.id, id));

  return profile;
}

export async function listActiveSessions(id: string): Promise<ActiveSession[]> {
  return getDb()
    .select({ createdAt: session.createdAt, expiresAt: session.expiresAt, id: session.id })
    .from(session)
    .where(and(eq(session.userId, id), gt(session.expiresAt, new Date())))
    .orderBy(desc(session.createdAt), session.id);
}

export async function banUser(id: string, reason: string, expires: Date | null): Promise<boolean> {
  // Better Auth 1.7's ban endpoint performs these writes separately.
  return getDb().transaction(async (tx) => {
    const [updated] = await tx
      .update(user)
      .set({
        banExpires: expires,
        banned: true,
        banReason: reason,
        banRevision: sql`${user.banRevision} + 1`,
      })
      .where(and(eq(user.id, id), not(activeBan())))
      .returning({ id: user.id });
    if (!updated) return false;
    await tx.delete(session).where(eq(session.userId, id));

    return true;
  });
}

export async function unbanUser(id: string, revision: number): Promise<boolean> {
  const [updated] = await getDb()
    .update(user)
    .set({ banExpires: null, banned: false, banReason: null })
    .where(and(eq(user.id, id), eq(user.banRevision, revision), activeBan()))
    .returning({ id: user.id });

  return Boolean(updated);
}

export async function revokeSessions(id: string, sessionId?: string): Promise<boolean> {
  const removed = await getDb()
    .delete(session)
    .where(
      and(
        eq(session.userId, id),
        gt(session.expiresAt, new Date()),
        sessionId === undefined ? undefined : eq(session.id, sessionId),
      ),
    )
    .returning({ id: session.id });

  return removed.length > 0;
}
