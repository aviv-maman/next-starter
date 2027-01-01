import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { type DatabaseTransaction, getDb } from "./client.ts";
import { session, user } from "./schema/auth.ts";

export async function emailOwner(
  db: DatabaseTransaction | ReturnType<typeof getDb>,
  email: string,
): Promise<{ id: string; enabled: boolean } | undefined> {
  const [owner] = await db
    .select({ enabled: user.emailOtpEnabled, id: user.id })
    .from(user)
    .where(eq(user.email, email));

  return owner;
}

export async function lockCode(tx: DatabaseTransaction, identifier: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${identifier}, 0))`);
}

export async function connectEmail(
  sessionId: string,
  email: string,
): Promise<"connected" | "alreadyConnected" | "invalid"> {
  const db = getDb();
  const owner = db
    .select({ userId: session.userId })
    .from(session)
    .where(and(eq(session.id, sessionId), gt(session.expiresAt, sql`now() at time zone 'UTC'`)));
  const ownedEmail = and(eq(user.id, owner), eq(user.email, email));
  const [updated] = await db
    .update(user)
    .set({ emailOtpEnabled: true })
    .where(and(ownedEmail, eq(user.emailOtpEnabled, false)))
    .returning({ id: user.id });
  if (updated) return "connected";

  // Another tab may have connected the address while this form was open.
  const [existing] = await db
    .select({ enabled: user.emailOtpEnabled })
    .from(user)
    .where(ownedEmail);

  return existing?.enabled ? "alreadyConnected" : "invalid";
}
