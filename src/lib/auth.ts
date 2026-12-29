import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Session } from "better-auth";
import {
  APIError,
  addOAuthServerContext,
  createAuthMiddleware,
  getOAuthState,
  isAPIError,
} from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { getDb } from "../db/client.ts";
import { findInvitationId, redeemInvitation } from "../db/invitations.ts";
import * as schema from "../db/schema/auth.ts";
import { validateRuntimeEnv } from "../env.ts";

const env = validateRuntimeEnv(process.env);
const githubCallback = new AsyncLocalStorage<{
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
export function handleGitHubCallback(request: Request): Promise<Response> {
  return githubCallback.run({ headers: request.headers }, () => auth.handler(request));
}

const authDatabase: typeof database = (options) => {
  const adapter = database(options);
  const transaction = adapter.transaction;
  adapter.transaction = async (work) => {
    const callback = githubCallback.getStore();
    if (!callback || env.REGISTRATION_MODE !== "invitation") return transaction(work);
    const id = (await getOAuthState())?.serverContext?.invitationId;
    if (typeof id !== "string") return transaction(work);

    // Better Auth's consumeOne cannot return a SQL expression. Bind the user hook and
    // Better Auth's writes to the same Drizzle transaction, after GitHub verification.
    return getDb().transaction((tx) => {
      const redeem = (): Promise<boolean> => redeemInvitation(tx, id);
      const authTx = drizzleAdapter(tx, adapterConfig)(options);

      return githubCallback.run({ ...callback, redeem }, () => work(authTx));
    });
  };

  const create = adapter.create;
  adapter.create = async (input) => {
    const headers = githubCallback.getStore()?.headers;
    if (input.model !== "session" || !headers) return create(input);
    try {
      const current = await getStoredSession(headers);
      if (!current) return await create(input);

      return await transaction(async (tx) => {
        const removed = await tx.consumeOne({
          model: "session",
          where: [{ field: "id", value: current.id }],
        });
        if (!removed) throw new Error("Session changed during sign-in");

        return tx.create(input);
      });
    } catch {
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

export const auth = betterAuth({
  account: { accountLinking: { enabled: false }, encryptOAuthTokens: true },
  advanced: { database: { joins: true } },
  baseURL: env.BETTER_AUTH_URL,
  database: authDatabase,
  databaseHooks: {
    user: {
      create: {
        before: async () => {
          if (env.REGISTRATION_MODE === "open") return;
          if (env.REGISTRATION_MODE === "closed") {
            throw new APIError("FORBIDDEN", { code: "signup_disabled" });
          }
          if (!(await githubCallback.getStore()?.redeem?.())) {
            throw new APIError("FORBIDDEN", { code: "INVITATION_REQUIRED" });
          }
        },
      },
    },
  },
  hooks: {
    after: browserSession,
    before: createAuthMiddleware(async (ctx) => {
      // Only the application chooses GitHub permissions and OAuth state.
      if (ctx.path === "/sign-in/social") {
        if (ctx.body.scopes || ctx.body.additionalParams || ctx.body.additionalData) {
          throw new APIError("BAD_REQUEST");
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
      scope: ["user:email"],
    },
  },
});
