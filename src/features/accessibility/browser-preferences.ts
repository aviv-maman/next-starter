import {
  A11Y_COOKIE,
  type A11yPreferences,
  DEFAULT_A11Y_PREFERENCES,
  getA11yAttributes,
  parseA11yPreferences,
} from "./preferences";

export function readDocumentCookie(): string {
  const prefix = `${A11Y_COOKIE}=`;
  const saved = document.cookie.split(/; */).find((item) => item.startsWith(prefix));

  return saved?.slice(prefix.length) ?? "";
}

export function decodePreferences(value: string): A11yPreferences {
  // Next.js decodes request cookies once and skips invalid escapes.
  try {
    return parseA11yPreferences(decodeURIComponent(value));
  } catch {
    return DEFAULT_A11Y_PREFERENCES;
  }
}

export function applyDocumentPreferences(preferences: A11yPreferences): void {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(getA11yAttributes(preferences))) {
    if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  }
}
