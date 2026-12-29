import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Session } from "better-auth";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { getDb } from "../db/client.ts";
import * as schema from "../db/schema/auth.ts";
import { validateRuntimeEnv } from "../env.ts";

const env = validateRuntimeEnv(process.env);
const callbackHeaders = new AsyncLocalStorage<Headers>();
const database = drizzleAdapter(getDb(), { provider: "pg", schema, transaction: true });

async function getStoredSession(headers: Headers): Promise<Session | null> {
  const current = await auth.api.getSession({
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  });

  return current?.session ?? null;
}

// Scope replacement to this OAuth callback. Provider requests and state verification
// finish before the adapter opens a transaction for the two session writes.
export function handleGitHubCallback(request: Request): Promise<Response> {
  return callbackHeaders.run(request.headers, () => auth.handler(request));
}

const sessionDatabase: typeof database = (options) => {
  const adapter = database(options);
  const create = adapter.create;
  adapter.create = async (input) => {
    const headers = callbackHeaders.getStore();
    if (input.model !== "session" || !headers) return create(input);
    try {
      const current = await getStoredSession(headers);
      if (!current) return await create(input);

      return await adapter.transaction(async (tx) => {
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
  database: sessionDatabase,
  hooks: {
    after: browserSession,
    before: createAuthMiddleware(async (ctx) => {
      // Only the application chooses GitHub permissions and OAuth state.
      if (
        ctx.path === "/sign-in/social" &&
        (ctx.body.scopes || ctx.body.additionalParams || ctx.body.additionalData)
      ) {
        throw new APIError("BAD_REQUEST");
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
      disableSignUp: env.REGISTRATION_MODE !== "open",
      scope: ["user:email"],
    },
  },
});
