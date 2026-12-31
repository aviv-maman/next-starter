import { createContext, use } from "react";
import type { A11yOption, A11yPreferences, A11yTextSize } from "./preferences";

type AccessibilityContextValue = Readonly<{
  preferences: A11yPreferences;
  shouldReduceMotion: boolean;
  shouldIncreaseContrast: boolean;
  forcedColorsActive: boolean;
  hasFinePointer: boolean;
  setTextSize: (size: A11yTextSize) => void;
  setOption: (option: A11yOption, enabled: boolean) => void;
  reset: () => void;
  isDefault: boolean;
  isReady: boolean;
}>;

export const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function useAccessibility(): AccessibilityContextValue {
  const context = use(AccessibilityContext);

  if (!context) {
    throw new Error("useAccessibility must be used within AccessibilityProvider.");
  }

  return context;
}
