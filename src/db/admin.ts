import "server-only";
import { and, eq, gt, gte, ilike, not, or, type SQL, sql } from "drizzle-orm";
import { type DatabaseTransaction, getDb } from "./client.ts";
import { auditEvent } from "./schema/audit.ts";
import { session, user } from "./schema/auth.ts";

const pageSize = 20;
const summary = { email: user.email, id: user.id, name: user.name };
type UserSummary = Pick<typeof user.$inferSelect, "email" | "id" | "name"> & { banned: boolean };
export type UserProfile = UserSummary &
  Pick<typeof user.$inferSelect, "createdAt" | "banExpires" | "banReason" | "banRevision">;
export type Directory = { users: UserSummary[]; hasNext: boolean };
export type ModerationIds = Readonly<{ actorId: string; targetId: string }>;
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

async function recordChange(
  tx: DatabaseTransaction,
  { actorId, targetId }: ModerationIds,
  action: typeof auditEvent.$inferInsert.action,
  affectedSessions: number | null,
): Promise<void> {
  if (affectedSessions === null) throw new Error("Missing session deletion count");
  const result = await tx
    .insert(auditEvent, "action", "actorId", "targetId", "affectedSessions")
    .values({ action, actorId, affectedSessions, targetId });
  if (result.rowCount !== 1) throw new Error("Audit event was not recorded");
}

export async function updateDisplayName(
  ids: ModerationIds,
  expectedName: string,
  name: string,
): Promise<boolean> {
  if (name === expectedName) return false;

  return getDb().transaction(async (tx) => {
    const [updated] = await tx
      .update(user)
      .set({ name })
      .where(and(eq(user.id, ids.targetId), eq(user.name, expectedName)))
      .returning({ id: user.id });
    if (!updated) return false;
    await recordChange(tx, ids, "updateDisplayName", 0);

    return true;
  });
}

export async function banUser(
  ids: ModerationIds,
  reason: string,
  expires: Date | null,
): Promise<boolean> {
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
      .where(and(eq(user.id, ids.targetId), not(activeBan())))
      .returning({ id: user.id });
    if (!updated) return false;
    const removed = await tx.delete(session).where(eq(session.userId, ids.targetId));
    await recordChange(tx, ids, "ban", removed.rowCount);

    return true;
  });
}

export async function editBan(
  ids: ModerationIds,
  revision: number,
  reason: string,
  durationMs: number | null | "keep",
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [ban] = await tx
      .select({ expires: user.banExpires, reason: user.banReason })
      .from(user)
      .where(and(eq(user.id, ids.targetId), eq(user.banned, true), eq(user.banRevision, revision)))
      .for("update");
    // Check the old deadline and start the new duration after any lock wait.
    const now = Date.now();
    if (!ban || (ban.expires && ban.expires.getTime() < now)) return false;
    const expires = typeof durationMs === "number" ? new Date(now + durationMs) : durationMs;
    const sameExpiry = expires === "keep" || expires?.getTime() === ban.expires?.getTime();
    if (reason === ban.reason && sameExpiry) return false;

    const [updated] = await tx
      .update(user)
      .set({
        banExpires: expires === "keep" ? user.banExpires : expires,
        banReason: reason,
        banRevision: sql`${user.banRevision} + 1`,
      })
      .where(eq(user.id, ids.targetId))
      .returning({ id: user.id });
    if (!updated) return false;
    await recordChange(tx, ids, "editBan", 0);

    return true;
  });
}

export async function unbanUser(ids: ModerationIds, revision: number): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [updated] = await tx
      .update(user)
      .set({ banExpires: null, banned: false, banReason: null })
      .where(and(eq(user.id, ids.targetId), eq(user.banRevision, revision), activeBan()))
      .returning({ id: user.id });
    if (!updated) return false;
    await recordChange(tx, ids, "unban", 0);

    return true;
  });
}

export async function revokeSessions(ids: ModerationIds, sessionId?: string): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const removed = await tx
      .delete(session)
      .where(
        and(
          eq(session.userId, ids.targetId),
          gt(session.expiresAt, new Date()),
          sessionId === undefined ? undefined : eq(session.id, sessionId),
        ),
      );
    if (removed.rowCount === 0) return false;
    const action = sessionId === undefined ? "revokeAll" : "revokeSession";
    await recordChange(tx, ids, action, removed.rowCount);

    return true;
  });
}
