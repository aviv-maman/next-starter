"use client";
import {
  type FC,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { AccessibilityContext } from "./accessibility-context";
import {
  A11Y_COOKIE,
  type A11yOption,
  type A11yPreferences,
  type A11yTextSize,
  DEFAULT_A11Y_PREFERENCES,
  getA11yAttributes,
  isDefaultA11yPreferences,
  parseA11yPreferences,
  serializeA11yPreferences,
} from "./preferences";

const COOKIE_MAX_AGE_SECONDS = 31_536_000;

type AccessibilityProviderProps = Readonly<{
  children: ReactNode;
  initialA11yPreferences: A11yPreferences;
}>;

function readDocumentCookie(): string {
  const prefix = `${A11Y_COOKIE}=`;
  const saved = document.cookie.split(/; */).find((item) => item.startsWith(prefix));

  return saved?.slice(prefix.length) ?? "";
}

async function readPreferenceCookie(): Promise<string> {
  // Firefox can return a stale document.cookie after simultaneous changes in two tabs.
  if (window.cookieStore) return (await window.cookieStore.get(A11Y_COOKIE))?.value ?? "";

  // WebKit can deliver a cross-tab notification before updating document.cookie.
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0));

  return readDocumentCookie();
}

function decodePreferences(value: string): A11yPreferences {
  // Next.js decodes request cookies once and skips invalid escapes.
  try {
    return parseA11yPreferences(decodeURIComponent(value));
  } catch {
    return DEFAULT_A11Y_PREFERENCES;
  }
}

export const AccessibilityProvider: FC<AccessibilityProviderProps> = ({
  children,
  initialA11yPreferences,
}) => {
  const [preferences, setPreferences] = useState(initialA11yPreferences);
  const [isReady, setIsReady] = useState(false);
  const latest = useRef(initialA11yPreferences);
  const lastSaved = useRef(serializeA11yPreferences(initialA11yPreferences));
  const revision = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);

  const applyPreferences = useCallback((next: A11yPreferences): void => {
    // Several actions can run before React renders the next set of preferences.
    latest.current = next;
    setPreferences(next);
  }, []);

  // A delayed refresh can replace the root attributes while React keeps the current choices.
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(getA11yAttributes(preferences))) {
      if (root.getAttribute(name) !== value) root.setAttribute(name, value);
    }
  });

  useEffect(() => {
    const sync = async (event?: MessageEvent<unknown>): Promise<void> => {
      // A newer read or local edit takes precedence while the cookie read is pending.
      const current = ++revision.current;
      try {
        const announced = event?.data;
        let saved = await readPreferenceCookie();
        if (current !== revision.current) return;
        // The broadcast can arrive before the cookie. A competing save may also have won.
        if (typeof announced === "string" && saved !== announced) {
          saved = await readPreferenceCookie();
          if (current !== revision.current) return;
        }
        const next = decodePreferences(saved);
        // Preserve an unsaved edit unless another tab confirmed this same value.
        const value = serializeA11yPreferences(next);
        if (value === lastSaved.current && announced !== value) return;
        lastSaved.current = value;
        applyPreferences(next);
      } catch {
        // Keep the server settings or the latest local edit.
      }
    };

    const handlePageShow = (event: PageTransitionEvent): void => {
      if (event.persisted) void sync();
    };

    try {
      channel.current = new BroadcastChannel(A11Y_COOKIE);
      channel.current.onmessage = sync;
    } catch {
      // Cross-tab updates are optional.
    }

    window.addEventListener("pageshow", handlePageShow);
    void sync();
    setIsReady(true);

    return () => {
      revision.current++;
      window.removeEventListener("pageshow", handlePageShow);
      channel.current?.close();
      channel.current = null;
    };
  }, [applyPreferences]);

  const update = (next: A11yPreferences): void => {
    revision.current++;
    applyPreferences(next);
    const value = serializeA11yPreferences(next);
    try {
      const maxAge = value ? COOKIE_MAX_AGE_SECONDS : 0;
      const secure = location.protocol === "https:" ? "; Secure" : "";
      // biome-ignore lint/suspicious/noDocumentCookie: Support browsers without cookieStore.
      document.cookie = `${A11Y_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
      // Browsers can silently ignore a write or deletion. Announce only confirmed changes.
      if (readDocumentCookie() !== value) return;
      lastSaved.current = value;
      channel.current?.postMessage(value);
    } catch {
      // The current tab can still apply settings when storage is unavailable.
    }
  };

  const setTextSize = (size: A11yTextSize): void => {
    update({ options: latest.current.options, size });
  };

  const setOption = (option: A11yOption, enabled: boolean): void => {
    const { options, size } = latest.current;
    if (options.includes(option) === enabled) return;
    update({
      options: enabled ? [...options, option] : options.filter((item) => item !== option),
      size,
    });
  };

  const reset = (): void => update(DEFAULT_A11Y_PREFERENCES);
  const isDefault = isDefaultA11yPreferences(preferences);

  // Avoid starting optional motion before the browser reports its preference.
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const prefersMoreContrast = useMediaQuery("(prefers-contrast: more)");
  const forcedColorsActive = useMediaQuery("(forced-colors: active)");
  const hasFinePointer = useMediaQuery("(any-pointer: fine)");
  const shouldReduceMotion = prefersReducedMotion || preferences.options.includes("reducedMotion");
  const shouldIncreaseContrast =
    prefersMoreContrast || (!forcedColorsActive && preferences.options.includes("highContrast"));

  return (
    <AccessibilityContext
      value={{
        forcedColorsActive,
        hasFinePointer,
        isDefault,
        isReady,
        preferences,
        reset,
        setOption,
        setTextSize,
        shouldIncreaseContrast,
        shouldReduceMotion,
      }}
    >
      {children}
    </AccessibilityContext>
  );
};
