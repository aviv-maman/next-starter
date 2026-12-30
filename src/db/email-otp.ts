import "server-only";
import { and, eq, gt } from "drizzle-orm";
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

export async function connectEmail(sessionId: string, email: string): Promise<boolean> {
  const db = getDb();
  const owner = db
    .select({ userId: session.userId })
    .from(session)
    .where(and(eq(session.id, sessionId), gt(session.expiresAt, new Date())));
  const [updated] = await db
    .update(user)
    .set({ emailOtpEnabled: true })
    .where(and(eq(user.id, owner), eq(user.email, email)))
    .returning({ id: user.id });

  return Boolean(updated);
}
