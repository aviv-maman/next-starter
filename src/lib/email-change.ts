import "server-only";
import { createHmac } from "node:crypto";
import { runWithTransaction } from "@better-auth/core/context";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { GenericEndpointContext, Session, User } from "better-auth";
import { APIError, isAPIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins/email-otp";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client.ts";
import { lockCode } from "../db/email-otp.ts";
import * as schema from "../db/schema/auth.ts";
import { recordSecurityEvent } from "../db/security-events.ts";
import type { Locale } from "../i18n/locales.ts";
import { notifyAccountChange, sendEmailCode } from "./email.ts";

const address = z.email().max(254).toLowerCase();

export async function changeAccountEmail(
  ctx: GenericEndpointContext,
  { session, user }: { session: Session; user: User },
  locale: Locale,
  isFresh: (createdAt: Date) => boolean,
): Promise<void> {
  const parsed = address.safeParse(ctx.body.newEmail);
  const otp: unknown = ctx.body.otp;
  const finish = ctx.path === "/email-otp/change-email";
  if (
    !parsed.success ||
    parsed.data === user.email ||
    !user.emailVerified ||
    (otp !== undefined && (typeof otp !== "string" || !/^\d{6}$/.test(otp))) ||
    (finish && !otp)
  ) {
    throw new APIError("BAD_REQUEST");
  }
  const newEmail = parsed.data;
  // Better Auth shares the current-inbox identifier with email linking. Bind both
  // proofs to this particular change so another operation or session cannot use them.
  let delivery: { email: string; otp: string } | undefined;
  const { endpoints } = emailOTP({
    changeEmail: { enabled: true, verifyCurrentEmail: true },
    async sendVerificationOTP({ email, otp }) {
      delivery = { email, otp };
    },
    storeOTP: {
      async hash(code) {
        return createHmac("sha256", ctx.context.secret)
          .update(JSON.stringify(["change-email", session.id, user.id, user.email, newEmail, code]))
          .digest("base64url");
      },
    },
  });
  const result = await getDb().transaction(async (tx) => {
    // Lock in the same order as sign-in and bans. Reject stale tabs before consuming a code.
    const [owner] = await tx
      .select({
        banned: schema.user.banned,
        email: schema.user.email,
        verified: schema.user.emailVerified,
      })
      .from(schema.user)
      .where(eq(schema.user.id, user.id))
      .for("update");
    const [active] = await tx
      .select({ createdAt: schema.session.createdAt, expiresAt: schema.session.expiresAt })
      .from(schema.session)
      .where(and(eq(schema.session.id, session.id), eq(schema.session.userId, user.id)))
      .for("update");
    if (
      !owner?.verified ||
      owner.banned ||
      owner.email !== user.email ||
      !active ||
      active.expiresAt.getTime() <= Date.now() ||
      !isFresh(active.createdAt)
    ) {
      throw new APIError("FORBIDDEN", { code: "SESSION_NOT_FRESH" });
    }

    const adapter = drizzleAdapter(tx, { provider: "pg", schema })(ctx.context.options);
    // Join Better Auth's atomic OTP consumption to the locked account update.
    return runWithTransaction(adapter, async () => {
      const input = { context: ctx.context, headers: ctx.headers, request: ctx.request };
      if (otp === undefined) {
        const identifier = `email-verification-otp-${user.email}`;
        await lockCode(tx, identifier);
        const existing = await ctx.context.internalAdapter.findVerificationValue(identifier);
        if (existing && Date.now() - existing.createdAt.getTime() < 60_000) return;
        await endpoints.sendVerificationOTP({
          ...input,
          body: { email: user.email, type: "email-verification" },
        });
        return;
      }
      try {
        if (!finish) {
          await endpoints.requestEmailChangeEmailOTP({ ...input, body: { newEmail, otp } });
          return;
        }
        await endpoints.changeEmailEmailOTP({ ...input, body: { newEmail, otp } });
      } catch (error) {
        // Commit failed guesses so retries cannot reset the plugin's attempt counter.
        if (isAPIError(error) && (error.status === "BAD_REQUEST" || error.status === "FORBIDDEN"))
          return error;
        throw error;
      }
      // Take both issuance locks in a stable order before invalidating either address.
      for (const email of [user.email, newEmail].sort()) {
        await lockCode(tx, `sign-in-otp-${email}`);
      }
      await tx
        .delete(schema.verification)
        .where(
          inArray(schema.verification.identifier, [
            `sign-in-otp-${user.email}`,
            `sign-in-otp-${newEmail}`,
            `email-verification-otp-${user.email}`,
            `email-verification-otp-${newEmail}`,
          ]),
        );

      return;
    });
  });
  if (result) throw result;
  if (delivery)
    await sendEmailCode(
      delivery.email,
      delivery.otp,
      otp === undefined ? "current" : "change",
      locale,
    );
  if (finish) {
    await notifyAccountChange(user, { type: "changeEmail" });
    await recordSecurityEvent(user.id, "changeEmail");
  }
}
