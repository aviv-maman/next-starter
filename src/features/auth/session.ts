import "server-only";
import { headers } from "next/headers";

type Session = Readonly<{
  createdAt: Date;
  user: Readonly<{ id: string; name: string; email: string }>;
}>;

export async function getSession(): Promise<Session | null> {
  const requestHeaders = await headers();
  // Load the configured instance at request time so builds need no credentials.
  const { auth } = await import("@/lib/auth");
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const { email, id, name } = result.user;

  return { createdAt: result.session.createdAt, user: { email, id, name } };
}
