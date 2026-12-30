import "server-only";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { getDb } from "./client.ts";
import { session } from "./schema/auth.ts";
import { securityEvent } from "./schema/security-events.ts";

type SecurityEvent = Pick<
  typeof securityEvent.$inferSelect,
  "action" | "createdAt" | "id" | "provider"
>;

export async function recordSecurityEvent(
  userId: string,
  action: SecurityEvent["action"],
  provider?: string,
): Promise<void> {
  try {
    await getDb().transaction(async (tx) => {
      // Cancel a blocked insert in PostgreSQL without changing the pooled connection's defaults.
      await tx.execute(sql`set local statement_timeout = '500ms'`);
      await tx
        .insert(securityEvent, "action", "provider", "userId")
        .values({ action, provider, userId });
    });
  } catch {
    // Personal history must not turn a completed sign-in or sign-out into a failure.
    process.stderr.write("Could not record account security activity.\n");
  }
}

export async function listSecurityEvents(sessionId: string): Promise<SecurityEvent[]> {
  return getDb()
    .select({
      action: securityEvent.action,
      createdAt: securityEvent.createdAt,
      id: securityEvent.id,
      provider: securityEvent.provider,
    })
    .from(securityEvent)
    .innerJoin(session, eq(session.userId, securityEvent.userId))
    .where(and(eq(session.id, sessionId), gt(session.expiresAt, new Date())))
    .orderBy(desc(securityEvent.createdAt), desc(securityEvent.id))
    .limit(20);
}
