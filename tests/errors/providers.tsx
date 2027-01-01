import type { FC, ReactNode } from "react";
import { cookies } from "next/headers";
import { AccessibilityProvider } from "@/features/accessibility/accessibility-provider";
import type { A11yPreferences } from "@/features/accessibility/preferences";
import { IntlErrorProvider } from "@/i18n/intl-error-provider";

type ProvidersProps = Readonly<{
  children: ReactNode;
  initialA11yPreferences: A11yPreferences;
}>;

// Trigger a layout failure without replacing the real document or translation provider.
export const Providers: FC<ProvidersProps> = async ({ children, initialA11yPreferences }) => {
  if ((await cookies()).get("failure")?.value === "layout") throw new Error("Synthetic failure");

  return (
    <IntlErrorProvider>
      <AccessibilityProvider initialA11yPreferences={initialA11yPreferences}>
        {children}
      </AccessibilityProvider>
    </IntlErrorProvider>
  );
};
