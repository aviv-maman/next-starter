export const A11Y_COOKIE = "accessibility";
export const A11Y_TEXT_SIZES = ["100", "125", "150", "200"] as const;
export const A11Y_OPTIONS = [
  "highContrast",
  "grayscale",
  "highlightLinks",
  "readableFont",
  "textSpacing",
  "reducedMotion",
  "largeCursor",
] as const;

export type A11yTextSize = (typeof A11Y_TEXT_SIZES)[number];
export type A11yOption = (typeof A11Y_OPTIONS)[number];

export type A11yPreferences = Readonly<{
  size: A11yTextSize;
  options: readonly A11yOption[];
}>;

export const DEFAULT_A11Y_PREFERENCES: A11yPreferences = { options: [], size: "100" };

export function isDefaultA11yPreferences({ size, options }: A11yPreferences): boolean {
  return size === DEFAULT_A11Y_PREFERENCES.size && options.length === 0;
}

function normalizeOptions(values: readonly string[]): A11yOption[] {
  return A11Y_OPTIONS.filter((option) => values.includes(option));
}

export function parseA11yPreferences(value?: string): A11yPreferences {
  if (!value) return DEFAULT_A11Y_PREFERENCES;
  const [size, ...options] = value.split(".");

  return {
    options: normalizeOptions(options),
    size: A11Y_TEXT_SIZES.find((item) => item === size) ?? DEFAULT_A11Y_PREFERENCES.size,
  };
}

export function serializeA11yPreferences(preferences: A11yPreferences): string {
  if (isDefaultA11yPreferences(preferences)) return "";

  return [preferences.size, ...normalizeOptions(preferences.options)].join(".");
}

export function getA11yAttributes({ size, options }: A11yPreferences): Record<string, string> {
  return { "data-a11y-options": options.join(" "), "data-a11y-size": size };
}
