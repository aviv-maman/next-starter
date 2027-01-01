import "server-only";
import { hash, randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { type DatabaseTransaction, getDb } from "./client.ts";
import { invitation } from "./schema/invitations.ts";

export async function issueInvitation(): Promise<{ code: string; expiresAt: Date; id: string }> {
  const code = randomBytes(32).toString("base64url");
  const [row] = await getDb()
    .insert(invitation)
    .values({ codeHash: hash("sha256", code) })
    .returning({ expiresAt: invitation.expiresAt, id: invitation.id });
  if (!row) throw new Error("Invitation was not created");

  return { ...row, code };
}

export async function revokeInvitation(id: string): Promise<boolean> {
  const [row] = await getDb()
    .delete(invitation)
    .where(eq(invitation.id, id))
    .returning({ id: invitation.id });

  return Boolean(row);
}

export async function findInvitationId(
  code: string,
  db: DatabaseTransaction | ReturnType<typeof getDb> = getDb(),
): Promise<string | undefined> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) return;
  const [row] = await db
    .select({ id: invitation.id })
    .from(invitation)
    .where(
      and(
        eq(invitation.codeHash, hash("sha256", code)),
        gt(invitation.expiresAt, sql`clock_timestamp()`),
      ),
    );

  return row?.id;
}

export async function redeemInvitation(tx: DatabaseTransaction, id: string): Promise<boolean> {
  // RETURNING runs after any row lock wait. A false result must abort the registration transaction.
  const [row] = await tx
    .delete(invitation)
    .where(eq(invitation.id, id))
    .returning({ valid: sql<boolean>`${invitation.expiresAt} > clock_timestamp()` });

  return row?.valid === true;
}
