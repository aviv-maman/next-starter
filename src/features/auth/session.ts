import "server-only";
import { headers } from "next/headers";

export type Session = Readonly<{
  createdAt: Date;
  isAdmin: boolean;
  user: Readonly<{ id: string; name: string; email: string }>;
}>;

export async function getSession(): Promise<Session | null> {
  const requestHeaders = await headers();
  // Load the configured instance at request time so builds need no credentials.
  const { auth, isAdmin } = await import("@/lib/auth");
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const { email, id, name } = result.user;

  return { createdAt: result.session.createdAt, isAdmin: isAdmin(id), user: { email, id, name } };
}
