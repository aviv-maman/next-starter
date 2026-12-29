import "server-only";
import { headers } from "next/headers";

export type Session = Readonly<{
  createdAt: Date;
  id: string;
  isAdmin: boolean;
  isFresh: boolean;
  user: Readonly<{ id: string; name: string; email: string }>;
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

async function readSession(requestHeaders: Headers): Promise<Session | null> {
  // Load the configured instance at request time so builds need no credentials.
  const { auth, isAdmin } = await import("@/lib/auth");
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const { email, id, name } = result.user;
  const { createdAt } = result.session;
  const { freshAge } = auth.options.session;

  return {
    createdAt,
    id: result.session.id,
    isAdmin: isAdmin(id),
    isFresh: freshAge === 0 || Date.now() - createdAt.getTime() < freshAge * 1000,
    user: { email, id, name },
  };
}
