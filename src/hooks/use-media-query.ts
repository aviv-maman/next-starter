import { useMemo, useSyncExternalStore } from "react";

export function useMediaQuery(query: string, fallback = false): boolean {
  // Keep the same query and subscription across unrelated preference changes.
  const media = useMemo(() => {
    const list = typeof window === "undefined" ? undefined : window.matchMedia(query);

    return {
      getSnapshot: () => list?.matches ?? fallback,
      subscribe: (notify: () => void) => {
        list?.addEventListener("change", notify);

        return () => list?.removeEventListener("change", notify);
      },
    };
  }, [query, fallback]);

  return useSyncExternalStore(media.subscribe, media.getSnapshot, () => fallback);
}
