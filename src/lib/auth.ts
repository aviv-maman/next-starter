import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, hash } from "node:crypto";
import { runWithAdapter } from "@better-auth/core/context";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { GenericEndpointContext, Session } from "better-auth";
import {
  APIError,
  addOAuthServerContext,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
  getOAuthState,
  isAPIError,
} from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { admin } from "better-auth/plugins/admin";
import { userAc } from "better-auth/plugins/admin/access";
import { emailOTP } from "better-auth/plugins/email-otp";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/client.ts";
import { connectEmail, emailOwner, lockCode } from "../db/email-otp.ts";
import { findInvitationId, redeemInvitation } from "../db/invitations.ts";
import * as schema from "../db/schema/auth.ts";
import { recordSecurityEvent } from "../db/security-events.ts";
import { getEmailConfig, validateRuntimeEnv } from "../env.ts";
import { AUTH_LOCALE_HEADER, DEFAULT_LOCALE, LOCALES, type Locale } from "../i18n/locales.ts";
import { notifyAccountChange, sendEmailCode } from "./email.ts";
import { changeAccountEmail } from "./email-change.ts";

const env = validateRuntimeEnv(process.env);
export const emailSignInEnabled = env.EMAIL_OTP_ENABLED;
export const emailChangesEnabled = Boolean(getEmailConfig(process.env));

const adminPlugin = admin({
  adminRoles: [],
  adminUserIds: env.ADMIN_USER_IDS,
  bannedUserMessage: "",
  roles: { user: userAc },
});

function getEmailLocale(headers?: Headers): Locale {
  const language = headers?.get(AUTH_LOCALE_HEADER);

  return LOCALES.find((locale) => locale === language) ?? DEFAULT_LOCALE;
}

function signInHash(email: string, owner: string | null, otp: string): string {
  const digest = createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(JSON.stringify(["sign-in", email, owner, otp]))
    .digest("base64url");

  // The prefix lets us discard stale guesses without knowing the original code.
  return `${owner ?? ""}.${digest}`;
}

const emailOptions = {
  disableSignUp: env.REGISTRATION_MODE === "closed",
  async sendVerificationOTP({ email, otp, type }, ctx): Promise<void> {
    await sendEmailCode(
      email,
      otp,
      type === "email-verification" ? "connect" : "signIn",
      getEmailLocale(ctx?.headers),
    );
  },
} satisfies Parameters<typeof emailOTP>[0];

const emailPlugin = emailOTP({
  ...emailOptions,
  storeOTP: {
    async hash(otp) {
      const request = signIn.getStore();
      // Connection codes keep Better Auth?s default SHA-256 format.
      if (request?.method !== "email-otp") return hash("sha256", otp, "base64url");
      if (!request.email) throw new APIError("BAD_REQUEST");
      const owner = await emailOwner(getDb(), request.email);
      request.ownerId = owner?.id ?? null;

      return signInHash(request.email, request.ownerId, otp);
    },
  },
});

export function isAdmin(userId: string): boolean {
  return env.ADMIN_USER_IDS.includes(userId);
}

export function isFreshSession(createdAt: Date): boolean {
  const { freshAge } = auth.options.session;

  return freshAge === 0 || Date.now() - createdAt.getTime() < freshAge * 1000;
}

type SignInMethod = { method: "oauth"; provider: string } | { method: "email-otp" };

const signIn = new AsyncLocalStorage<
  SignInMethod & {
    headers: Headers;
    email?: string;
    // null proves the code was issued for registration. Only the insert can supply its new ID.
    ownerId?: string | null;
    redeem?: () => Promise<boolean>;
  }
>();
const adapterConfig = { provider: "pg", schema } as const;
const database = drizzleAdapter(getDb(), { ...adapterConfig, transaction: true });

async function requestEmailCode(ctx: GenericEndpointContext): Promise<void> {
  const { type } = ctx.body;
  if (type !== "sign-in" && type !== "email-verification") throw new APIError("BAD_REQUEST");
  const email = z.email().toLowerCase().safeParse(ctx.body.email);
  if (!email.success) throw new APIError("BAD_REQUEST");

  // Serialize issuance even when the identifier has no verification row yet.
  const identifier = `${type}-otp-${email.data}`;
  await getDb().transaction(async (tx) => {
    await lockCode(tx, identifier);
    const adapter = drizzleAdapter(tx, adapterConfig)(ctx.context.options);
    await runWithAdapter(adapter, async () => {
      const existing = await ctx.context.internalAdapter.findVerificationValue(identifier);
      if (existing && Date.now() - existing.createdAt.getTime() < 60_000) return;

      let plugin = emailPlugin;
      if (type === "sign-in") {
        const owner = await emailOwner(tx, email.data);
        if (owner && !owner.enabled) return;
        if (!owner && env.REGISTRATION_MODE === "closed") return;
        if (!owner && env.REGISTRATION_MODE === "invitation") {
          const invitation = ctx.headers?.get("invitation-code");
          if (!invitation || !(await findInvitationId(invitation, tx))) return;
        }
        plugin = emailOTP({
          ...emailOptions,
          storeOTP: {
            async hash(otp) {
              return signInHash(email.data, owner?.id ?? null, otp);
            },
          },
        });
      }

      await plugin.endpoints.sendVerificationOTP({
        body: { email: email.data, type },
        context: ctx.context,
        headers: ctx.headers,
        request: ctx.request,
      });
    });
  });
}

async function getStoredSession(headers: Headers): Promise<Session | null> {
  const current = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });

  return current?.session ?? null;
}

// Keep registration and session replacement scoped to the request that proves identity.
export function handleSignIn(request: Request, method: SignInMethod): Promise<Response> {
  return signIn.run({ headers: request.headers, ...method }, () => auth.handler(request));
}

const authDatabase: typeof database = (options) => {
  const adapter = database(options);
  const transaction = adapter.transaction;
  adapter.transaction = async (work) => {
    const callback = signIn.getStore();
    if (callback?.method !== "oauth" || env.REGISTRATION_MODE !== "invitation")
      return transaction(work);
    const id = (await getOAuthState())?.serverContext?.invitationId;
    if (typeof id !== "string") return transaction(work);

    // Better Auth's consumeOne cannot return a SQL expression. Bind the user hook and
    // Better Auth's writes to the same Drizzle transaction, after provider verification.
    return getDb().transaction((tx) => {
      const redeem = (): Promise<boolean> => redeemInvitation(tx, id);
      const authTx = drizzleAdapter(tx, adapterConfig)(options);

      return signIn.run({ ...callback, redeem }, () => work(authTx));
    });
  };

  const update = adapter.update;
  adapter.update = (input) => {
    // The plugin clears an expired ban during sign-in. Never clear a newer ban.
    if (input.model !== "user" || input.update.banned !== false || !signIn.getStore())
      return update(input);

    return update({
      ...input,
      where: [...input.where, { field: "banExpires", operator: "lt", value: new Date() }],
    });
  };

  const create = adapter.create;
  adapter.create = async (input) => {
    const request = signIn.getStore();
    if (!request) return create(input);
    const { headers, method } = request;

    // Better Auth restores a consumed code after a wrong guess. Serialize the insert
    // with issuance and address cleanup, including for unclaimed addresses.
    if (input.model === "verification" && method === "email-otp") {
      const { email, ownerId } = request;
      if (!email || ownerId === undefined) throw new APIError("BAD_REQUEST");

      return getDb().transaction(async (tx) => {
        await lockCode(tx, `sign-in-otp-${email}`);
        const owner = await emailOwner(tx, email);
        const value: unknown = input.data.value;
        if (
          (owner?.id ?? null) !== ownerId ||
          typeof value !== "string" ||
          !value.startsWith(`${ownerId ?? ""}.`)
        ) {
          throw new APIError("BAD_REQUEST", { code: "INVALID_OTP" });
        }

        return drizzleAdapter(tx, adapterConfig)(options).create(input);
      });
    }
    try {
      // Unlike OAuth, Better Auth 1.7 inserts an email user without a registration transaction.
      if (input.model === "user" && method === "email-otp") {
        if (env.REGISTRATION_MODE !== "invitation") return await create(input);
        const code = headers.get("invitation-code");
        const id = code && (await findInvitationId(code));

        return await getDb().transaction(async (tx) => {
          if (!id || !(await redeemInvitation(tx, id))) {
            throw new APIError("FORBIDDEN", { code: "INVITATION_REQUIRED" });
          }

          return drizzleAdapter(tx, adapterConfig)(options).create(input);
        });
      }
      if (input.model !== "session") return create(input);
      const userId: unknown = input.data.userId;
      if (typeof userId !== "string") throw new Error("Missing session user");
      const current = await getStoredSession(headers);
      const expected =
        method === "oauth"
          ? (await getOAuthState())?.serverContext?.expectedSessionId
          : headers.get("expected-session-id");
      // Reauthentication can only replace the session that requested it.
      if (expected != null && (current?.id !== expected || current.userId !== userId)) {
        throw new APIError("FORBIDDEN", {
          code: method === "oauth" ? "reauthentication_failed" : "SESSION_NOT_FRESH",
        });
      }

      return await getDb().transaction(async (tx) => {
        // Serialize session issuance with a ban, which updates this row before revoking sessions.
        const [owner] = await tx
          .select({
            banned: schema.user.banned,
            email: schema.user.email,
            emailOtpEnabled: schema.user.emailOtpEnabled,
          })
          .from(schema.user)
          .where(eq(schema.user.id, userId))
          .for("share");
        if (owner?.banned) throw new APIError("FORBIDDEN", { code: "BANNED_USER" });
        // A registration or address change can race the lookup that verified the code.
        if (
          method === "email-otp" &&
          (request.ownerId !== userId || !owner?.emailOtpEnabled || owner.email !== request.email)
        ) {
          throw new APIError("FORBIDDEN", { code: "INVALID_OTP" });
        }
        const authTx = drizzleAdapter(tx, adapterConfig)(options);
        if (current) {
          const removed = await authTx.consumeOne({
            model: "session",
            where: [{ field: "id", value: current.id }],
          });
          if (!removed) throw new Error("Session changed during sign-in");
        }

        return authTx.create(input);
      });
    } catch (error) {
      if (isAPIError(error) && error.status === "FORBIDDEN") throw error;
      if (input.model === "user") {
        process.stderr.write("Could not register the email user.\n");
        throw new APIError("SERVICE_UNAVAILABLE", { code: "REGISTRATION_FAILED" });
      }
      process.stderr.write("Could not create the sign-in session.\n");
      throw new APIError("SERVICE_UNAVAILABLE", { code: "SESSION_CREATION_FAILED" });
    }
  };

  return adapter;
};

// Better Auth 1.7's signOut clears the cookie even if deleting the session fails.
async function revokeCurrentSession(headers: Headers): Promise<void> {
  try {
    const current = await getStoredSession(headers);
    if (!current) return;
    // A second tab can also finish signing out. Only the delete that wins records an event.
    const [removed] = await getDb()
      .delete(schema.session)
      .where(eq(schema.session.id, current.id))
      .returning({ userId: schema.session.userId });
    if (removed) await recordSecurityEvent(removed.userId, "signOut");
    else if (await getStoredSession(headers)) throw new Error("Session still active");
  } catch {
    process.stderr.write("Could not confirm session revocation.\n");
    throw new APIError("SERVICE_UNAVAILABLE", { code: "SESSION_REVOCATION_FAILED" });
  }
}

// Keep session tokens and full user records out of browser responses.
const browserResponse = createAuthMiddleware(async (ctx) => {
  if (!ctx.request) return;
  const { returned, newSession, session } = ctx.context;
  if (isAPIError(returned)) return;
  if (ctx.path === "/sign-in/email-otp") return ctx.json({ success: true });
  if (ctx.path === "/email-otp/verify-email") {
    if (
      !session ||
      !returned ||
      typeof returned !== "object" ||
      !("status" in returned) ||
      returned.status !== true
    ) {
      throw new APIError("FORBIDDEN");
    }

    const result = await connectEmail(session.session.id, session.user.email);
    if (result === "invalid") throw new APIError("FORBIDDEN");
    if (result === "connected") {
      await notifyAccountChange(session.user, { type: "link" });
      await recordSecurityEvent(session.user.id, "link");
    }

    return ctx.json({ success: true });
  }
  if (ctx.path !== "/get-session") return;
  const active = newSession ?? session;
  if (!returned || !active) return ctx.json(null);

  return ctx.json({
    needsRefresh:
      typeof returned === "object" && "needsRefresh" in returned && returned.needsRefresh === true,
    session: { createdAt: active.session.createdAt, expiresAt: active.session.expiresAt },
    user: { id: active.user.id },
  });
});

// Better Auth 1.7 encrypts access and refresh tokens. We don't need the ID token after sign-in.
const discardIdToken = async (): Promise<{ data: { idToken: null } }> => ({
  data: { idToken: null },
});

export const auth = betterAuth({
  account: {
    accountLinking: { allowDifferentEmails: false, disableImplicitLinking: true, enabled: true },
    encryptOAuthTokens: true,
  },
  advanced: { database: { joins: true } },
  baseURL: env.BETTER_AUTH_URL,
  database: authDatabase,
  databaseHooks: {
    account: {
      create: {
        after: async ({ userId }, ctx) => {
          const request = signIn.getStore();
          // Registration also creates an account. Only explicit linking adds a method.
          if (request?.method === "oauth" && (await getOAuthState())?.link) {
            // Use the account owner verified in validateUserInfo, never the provider profile.
            const owner = ctx?.context.session?.user;
            if (owner?.id === userId && owner.emailVerified) {
              await notifyAccountChange(owner, { provider: request.provider, type: "link" });
            }
            await recordSecurityEvent(userId, "link", request.provider);
          }
        },
        before: discardIdToken,
      },
      update: { before: discardIdToken },
    },
    session: {
      create: {
        after: async ({ userId }) => {
          const request = signIn.getStore();
          if (!request) return;
          const provider = request.method === "oauth" ? request.provider : undefined;
          await recordSecurityEvent(userId, "signIn", provider);
        },
      },
    },
    user: {
      create: {
        after: async ({ id }) => {
          const request = signIn.getStore();
          if (request?.method === "email-otp") request.ownerId = id;
        },
        before: async () => {
          if (env.REGISTRATION_MODE === "closed") {
            throw new APIError("FORBIDDEN", { code: "signup_disabled" });
          }
          const request = signIn.getStore();
          if (request?.method === "email-otp") {
            if (request.ownerId !== null) throw new APIError("FORBIDDEN", { code: "INVALID_OTP" });
            if (request.headers.has("expected-session-id")) {
              throw new APIError("FORBIDDEN", { code: "SESSION_NOT_FRESH" });
            }
            const { getTranslations } = await import("next-intl/server");
            const t = await getTranslations({
              locale: getEmailLocale(request.headers),
              namespace: "Email",
            });

            return { data: { emailOtpEnabled: true, name: t("defaultName") } };
          }
          if (env.REGISTRATION_MODE === "invitation" && !(await request?.redeem?.())) {
            throw new APIError("FORBIDDEN", { code: "INVITATION_REQUIRED" });
          }

          return;
        },
      },
    },
  },
  hooks: {
    after: browserResponse,
    before: createAuthMiddleware(async (ctx) => {
      const changing =
        ctx.path === "/email-otp/request-email-change" || ctx.path === "/email-otp/change-email";
      const sending = ctx.path === "/email-otp/send-verification-otp";
      const connecting =
        ctx.path === "/email-otp/verify-email" ||
        (sending && ctx.body.type === "email-verification");
      const social = ctx.path === "/sign-in/social" || ctx.path === "/link-social";
      const expected = ctx.headers?.get("expected-session-id");
      const reauthenticating =
        expected != null &&
        (ctx.path === "/sign-in/social" ||
          ctx.path === "/sign-in/email-otp" ||
          (sending && ctx.body.type === "sign-in"));
      if (ctx.path === "/link-social" || connecting || changing || reauthenticating) {
        const current = await getAuthoritativeSessionFromCtx(ctx);
        if (!current) throw new APIError("UNAUTHORIZED");
        if (
          expected !== current.session.id ||
          (!reauthenticating && !isFreshSession(current.session.createdAt))
        ) {
          throw new APIError("FORBIDDEN", { code: "SESSION_NOT_FRESH" });
        }
        if (changing) {
          if (!emailChangesEnabled) throw new APIError("FORBIDDEN");
          await changeAccountEmail(ctx, current, getEmailLocale(ctx.headers), isFreshSession);

          return ctx.json({ success: true });
        }
        if (social) {
          await addOAuthServerContext({ expectedSessionId: current.session.id });
        } else if (
          current.user.email !== ctx.body.email.toLowerCase() ||
          (reauthenticating && !current.user.emailOtpEnabled)
        ) {
          throw new APIError("FORBIDDEN");
        }
      }
      if (sending) {
        await requestEmailCode(ctx);

        return ctx.json({ success: true });
      }
      if (ctx.path === "/sign-in/email-otp") {
        const request = signIn.getStore();
        if (
          request?.method !== "email-otp" ||
          Object.keys(ctx.body).some((key) => key !== "email" && key !== "otp")
        ) {
          throw new APIError("BAD_REQUEST");
        }
        if (typeof ctx.body.email !== "string") throw new APIError("BAD_REQUEST");
        request.email = ctx.body.email.toLowerCase();
      }
      // Only the application chooses OAuth permissions and state.
      if (social) {
        if (ctx.body.scopes || ctx.body.additionalParams || ctx.body.additionalData) {
          throw new APIError("BAD_REQUEST");
        }
        if (ctx.path === "/link-social" || reauthenticating) return;
        const code = ctx.headers?.get("invitation-code");
        if (env.REGISTRATION_MODE === "invitation" && code) {
          const invitationId = await findInvitationId(code);
          if (invitationId) await addOAuthServerContext({ invitationId });
        }
      }
      if (ctx.path !== "/sign-out") return;
      if (!ctx.headers) throw new APIError("BAD_REQUEST");
      await revokeCurrentSession(ctx.headers);
      deleteSessionCookie(ctx);

      return ctx.json({ success: true });
    }),
  },
  logger: { disabled: true },
  onAPIError: { errorURL: env.BETTER_AUTH_URL },
  // Keep the schema and sign-in hooks. Configured IDs would have every plugin permission.
  // Only the application's server-side operations are available.
  plugins: [{ ...adminPlugin, endpoints: {} }, ...(emailChangesEnabled ? [emailPlugin] : [])],
  rateLimit: { enabled: true },
  secret: env.BETTER_AUTH_SECRET,
  session: {
    deferSessionRefresh: true,
    expiresIn: 604800,
    freshAge: 900,
    updateAge: 86400,
  },
  socialProviders: {
    github: {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
      disableDefaultScope: true,
      disableSignUp: env.REGISTRATION_MODE === "closed",
      enabled: Boolean(env.GITHUB_CLIENT_ID),
      scope: ["user:email"],
    },
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      disableIdTokenSignIn: true,
      disableSignUp: env.REGISTRATION_MODE === "closed",
      enabled: Boolean(env.GOOGLE_CLIENT_ID),
      includeGrantedScopes: false,
    },
  },
  user: {
    additionalFields: {
      emailOtpEnabled: { defaultValue: false, input: false, required: true, type: "boolean" },
    },
    validateUserInfo: async ({ source, user }, ctx) => {
      if (source.method !== "oauth") return;
      const expected = (await getOAuthState())?.serverContext?.expectedSessionId;
      if (source.action === "create-user") {
        if (expected !== undefined) return { error: "reauthentication_failed" };
        if (!user.emailVerified) return { error: "email_not_verified" };

        return;
      }
      if (expected === undefined && source.action !== "link-account") return;

      // Compare the application user ID, even when the provider email has changed.
      const current = await getAuthoritativeSessionFromCtx(ctx);
      if (!current || current.session.id !== expected || current.user.id !== user.id) {
        return { error: "reauthentication_failed" };
      }
      if (source.action === "link-account" && !isFreshSession(current.session.createdAt)) {
        return { error: "SESSION_NOT_FRESH" };
      }

      return;
    },
  },
});
