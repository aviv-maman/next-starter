import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Session } from "better-auth";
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
import { eq } from "drizzle-orm";
import { getDb } from "../db/client.ts";
import { findInvitationId, redeemInvitation } from "../db/invitations.ts";
import * as schema from "../db/schema/auth.ts";
import { validateRuntimeEnv } from "../env.ts";

const env = validateRuntimeEnv(process.env);
const adminPlugin = admin({
  adminRoles: [],
  adminUserIds: env.ADMIN_USER_IDS,
  bannedUserMessage: "",
  roles: { user: userAc },
});

export function isAdmin(userId: string): boolean {
  return env.ADMIN_USER_IDS.includes(userId);
}

export function isFreshSession(createdAt: Date): boolean {
  const { freshAge } = auth.options.session;

  return freshAge === 0 || Date.now() - createdAt.getTime() < freshAge * 1000;
}

const oauthCallback = new AsyncLocalStorage<{
  headers: Headers;
  redeem?: () => Promise<boolean>;
}>();
const adapterConfig = { provider: "pg", schema } as const;
const database = drizzleAdapter(getDb(), { ...adapterConfig, transaction: true });

async function getStoredSession(headers: Headers): Promise<Session | null> {
  const current = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });

  return current?.session ?? null;
}

// Keep each OAuth callback's registration and session replacement scoped to its request.
export function handleOAuthCallback(request: Request): Promise<Response> {
  return oauthCallback.run({ headers: request.headers }, () => auth.handler(request));
}

const authDatabase: typeof database = (options) => {
  const adapter = database(options);
  const transaction = adapter.transaction;
  adapter.transaction = async (work) => {
    const callback = oauthCallback.getStore();
    if (!callback || env.REGISTRATION_MODE !== "invitation") return transaction(work);
    const id = (await getOAuthState())?.serverContext?.invitationId;
    if (typeof id !== "string") return transaction(work);

    // Better Auth's consumeOne cannot return a SQL expression. Bind the user hook and
    // Better Auth's writes to the same Drizzle transaction, after provider verification.
    return getDb().transaction((tx) => {
      const redeem = (): Promise<boolean> => redeemInvitation(tx, id);
      const authTx = drizzleAdapter(tx, adapterConfig)(options);

      return oauthCallback.run({ ...callback, redeem }, () => work(authTx));
    });
  };

  const update = adapter.update;
  adapter.update = (input) => {
    // The plugin clears an expired ban during sign-in. Never clear a newer ban.
    if (input.model !== "user" || input.update.banned !== false || !oauthCallback.getStore())
      return update(input);

    return update({
      ...input,
      where: [...input.where, { field: "banExpires", operator: "lt", value: new Date() }],
    });
  };

  const create = adapter.create;
  adapter.create = async (input) => {
    const headers = oauthCallback.getStore()?.headers;
    if (input.model !== "session" || !headers) return create(input);
    try {
      const userId: unknown = input.data.userId;
      if (typeof userId !== "string") throw new Error("Missing session user");
      const current = await getStoredSession(headers);

      return await getDb().transaction(async (tx) => {
        // Serialize session issuance with a ban, which updates this row before revoking sessions.
        const [owner] = await tx
          .select({ banned: schema.user.banned })
          .from(schema.user)
          .where(eq(schema.user.id, userId))
          .for("share");
        if (owner?.banned) throw new APIError("FORBIDDEN", { code: "BANNED_USER" });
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
      if (isAPIError(error) && error.body?.code === "BANNED_USER") throw error;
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
    const { status } = await auth.api.revokeSession({
      body: { token: current.token },
      headers,
    });
    if (!status) throw new Error("Session still active");
  } catch {
    process.stderr.write("Could not confirm session revocation.\n");
    throw new APIError("SERVICE_UNAVAILABLE", { code: "SESSION_REVOCATION_FAILED" });
  }
}

// Limit both HTTP methods without changing the full server-side getSession result.
const browserSession = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/get-session" || !ctx.request) return;
  const { returned, newSession, session } = ctx.context;
  if (isAPIError(returned)) return;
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
      create: { before: discardIdToken },
      update: { before: discardIdToken },
    },
    user: {
      create: {
        before: async () => {
          if (env.REGISTRATION_MODE === "open") return;
          if (env.REGISTRATION_MODE === "closed") {
            throw new APIError("FORBIDDEN", { code: "signup_disabled" });
          }
          if (!(await oauthCallback.getStore()?.redeem?.())) {
            throw new APIError("FORBIDDEN", { code: "INVITATION_REQUIRED" });
          }
        },
      },
    },
  },
  hooks: {
    after: browserSession,
    before: createAuthMiddleware(async (ctx) => {
      // Only the application chooses OAuth permissions and state.
      if (ctx.path === "/sign-in/social" || ctx.path === "/link-social") {
        if (ctx.body.scopes || ctx.body.additionalParams || ctx.body.additionalData) {
          throw new APIError("BAD_REQUEST");
        }
        if (ctx.path === "/link-social") {
          const current = await getAuthoritativeSessionFromCtx(ctx);
          if (!current) throw new APIError("UNAUTHORIZED");
          if (
            ctx.headers?.get("expected-session-id") !== current.session.id ||
            !isFreshSession(current.session.createdAt)
          ) {
            throw new APIError("FORBIDDEN", { code: "SESSION_NOT_FRESH" });
          }

          return;
        }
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
  plugins: [{ ...adminPlugin, endpoints: {} }],
  rateLimit: { enabled: true },
  secret: env.BETTER_AUTH_SECRET,
  session: {
    deferSessionRefresh: true,
    expiresIn: 604800,
    freshAge: 86400,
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
    // Reject before creating a user or consuming a single-use invitation.
    validateUserInfo: ({ source, user }) => {
      if (source.method !== "oauth" || source.action !== "create-user" || user.emailVerified)
        return;

      return { error: "email_not_verified" };
    },
  },
});
