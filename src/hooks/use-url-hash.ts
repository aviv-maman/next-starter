import { useSyncExternalStore } from "react";

function subscribeToUrlHash(notify: () => void): () => void {
  // Native fragment changes fire hashchange. History API writes skip that event.
  window.addEventListener("hashchange", notify);
  window.navigation?.addEventListener("currententrychange", notify);

  return () => {
    window.removeEventListener("hashchange", notify);
    window.navigation?.removeEventListener("currententrychange", notify);
  };
}

export function useUrlHash(): string {
  return useSyncExternalStore(
    subscribeToUrlHash,
    () => window.location.hash,
    () => "",
  );
}
