import "server-only";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { getDb } from "./client.ts";
import { session } from "./schema/auth.ts";

export type ActiveSession = Pick<typeof session.$inferSelect, "id" | "createdAt" | "expiresAt">;

export async function listActiveSessions(userId: string): Promise<ActiveSession[]> {
  return getDb()
    .select({ createdAt: session.createdAt, expiresAt: session.expiresAt, id: session.id })
    .from(session)
    .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
    .orderBy(desc(session.createdAt), session.id);
}

export async function revokeOtherSessions(
  currentId: string,
  target: { scope: "one"; sessionId: string } | { scope: "all" },
): Promise<boolean> {
  const db = getDb();
  const now = new Date();
  // If sign-in replaced the verified session before this statement, nothing can match.
  const owner = db
    .select({ userId: session.userId })
    .from(session)
    .where(and(eq(session.id, currentId), gt(session.expiresAt, now)));
  const removed = await db
    .delete(session)
    .where(
      and(
        eq(session.userId, owner),
        ne(session.id, currentId),
        gt(session.expiresAt, now),
        target.scope === "all" ? undefined : eq(session.id, target.sessionId),
      ),
    )
    .returning({ id: session.id });

  return removed.length > 0;
}
