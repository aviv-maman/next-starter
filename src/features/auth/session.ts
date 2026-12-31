import "server-only";
import { cache } from "react";
import { headers } from "next/headers";

export type Session = Readonly<{
  createdAt: Date;
  id: string;
  isAdmin: boolean;
  isFresh: boolean;
  user: Readonly<{ id: string; name: string; email: string; emailOtpEnabled: boolean }>;
}>;

export async function getSession(): Promise<Session | null> {
  return readSession(await headers());
}

// Let Next.js handle headers() during prerendering. Only a failed lookup is unavailable.
export async function getAccountSession(): Promise<Session | null | undefined> {
  const requestHeaders = await headers();

  return readSession(requestHeaders).catch(() => {
    process.stderr.write("Could not verify the account session.\n");

    return undefined;
  });
}

// Both helpers pass the same headers() object during a server render.
const readSession = cache(async function readSession(
  requestHeaders: Headers,
): Promise<Session | null> {
  // Load the configured instance at request time so builds need no credentials.
  const { auth, emailSignInEnabled, isAdmin, isFreshSession } = await import("@/lib/auth");
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const { email, emailOtpEnabled, id, name } = result.user;
  const { createdAt } = result.session;

  return {
    createdAt,
    id: result.session.id,
    isAdmin: isAdmin(id),
    isFresh: isFreshSession(createdAt),
    user: { email, emailOtpEnabled: emailSignInEnabled && emailOtpEnabled, id, name },
  };
});

export type SignInProvider = Readonly<{ id: string; name: string }>;

export async function getSignInMethods(): Promise<{ email: boolean; providers: SignInProvider[] }> {
  const { auth, emailSignInEnabled } = await import("@/lib/auth");
  const { socialProviders } = await auth.$context;

  return {
    email: emailSignInEnabled,
    providers: socialProviders.map(({ id, name }) => ({ id, name })),
  };
}

export async function getLinkedProviders(): Promise<Set<string>> {
  const { auth } = await import("@/lib/auth");
  const accounts = await auth.api.listUserAccounts({ headers: await headers() });

  return new Set(accounts.map(({ providerId }) => providerId));
}
