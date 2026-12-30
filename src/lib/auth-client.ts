import { useEffect } from "react";
import { getGlobalBroadcastChannel } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

if (typeof window !== "undefined") {
  try {
    // WebKit needs a first read before it delivers Better Auth's cross-tab storage events.
    void window.localStorage.length;
  } catch {
    // Storage can be blocked. Session checks still run on mount and focus.
  }
}

const authClient = createAuthClient({ plugins: [emailOTPClient()] });
export const { emailOtp, linkSocial, signIn, signOut } = authClient;

let checkedInitialSession = false;

type SessionStatus = Readonly<{
  state: "pending" | "current" | "changed" | "error";
  signedInAt?: number;
}>;

export function useSessionStatus(userId: string | undefined): SessionStatus {
  const { data, error, isPending, isRefetching } = authClient.useSession();
  const pending = isPending || isRefetching;

  useEffect(() => {
    // OAuth finishes in a new document. Ask other tabs to recheck once, without sharing identity.
    if (checkedInitialSession || pending || error) return;
    checkedInitialSession = true;
    if (!userId || data?.user.id !== userId) return;
    getGlobalBroadcastChannel().post({
      clientId: crypto.randomUUID(),
      data: { trigger: "getSession" },
      event: "session",
    });
  }, [data?.user.id, error, pending, userId]);

  if (pending) return { state: "pending" };
  if (error && error.status !== 401) return { state: "error" };
  if (data?.user.id !== userId) return { state: "changed" };
  if (!data) return { state: "current" };
  // Better Auth retains the GET result when the deferred POST fails offline.
  if ("needsRefresh" in data && data.needsRefresh === true) return { state: "error" };

  return { signedInAt: data.session.createdAt.getTime(), state: "current" };
}
