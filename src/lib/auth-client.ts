import { useEffect } from "react";
import { getGlobalBroadcastChannel } from "better-auth/client";
import { createAuthClient } from "better-auth/react";

if (typeof window !== "undefined") {
  try {
    // WebKit needs a first read before it delivers Better Auth's cross-tab storage events.
    void window.localStorage.length;
  } catch {
    // Storage can be blocked. Session checks still run on mount and focus.
  }
}

const authClient = createAuthClient();
export const { signIn, signOut } = authClient;

let announced = false;

export function useSessionStatus(userId: string): "pending" | "active" | "changed" | "error" {
  const { data, error, isPending } = authClient.useSession();

  useEffect(() => {
    // OAuth finishes in a new document. Ask other tabs to recheck once, without sharing identity.
    if (announced || data?.user.id !== userId) return;
    announced = true;
    getGlobalBroadcastChannel().post({
      clientId: crypto.randomUUID(),
      data: { trigger: "getSession" },
      event: "session",
    });
  }, [data?.user.id, userId]);

  if (isPending) return "pending";
  if (error) return error.status === 401 ? "changed" : "error";
  if (data?.user.id !== userId) return "changed";
  // Better Auth retains the GET result when the deferred POST fails offline.
  if ("needsRefresh" in data && data.needsRefresh === true) return "error";

  return "active";
}
