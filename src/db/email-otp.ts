import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "./client.ts";
import { findInvitationId } from "./invitations.ts";
import { session, user } from "./schema/auth.ts";

export async function canSendSignInCode(
  email: string,
  mode: "open" | "invitation" | "closed",
  invitation: string | null,
): Promise<boolean> {
  const [owner] = await getDb()
    .select({ enabled: user.emailOtpEnabled })
    .from(user)
    .where(eq(user.email, email));
  if (owner) return owner.enabled;
  if (mode === "invitation") {
    return Boolean(invitation && (await findInvitationId(invitation)));
  }

  return mode === "open";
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
