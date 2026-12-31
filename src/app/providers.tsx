"use client";
import type { FC, ReactNode } from "react";
import { AccessibilityProvider } from "@/features/accessibility/accessibility-provider";
import type { A11yPreferences } from "@/features/accessibility/preferences";

type ProvidersProps = Readonly<{
  children: ReactNode;
  initialA11yPreferences: A11yPreferences;
}>;

export const Providers: FC<ProvidersProps> = ({ children, initialA11yPreferences }) => (
  <AccessibilityProvider initialA11yPreferences={initialA11yPreferences}>
    {children}
  </AccessibilityProvider>
);
