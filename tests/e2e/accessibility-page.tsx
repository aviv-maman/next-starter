"use client";
import { type ReactElement, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useAccessibility } from "@/features/accessibility/accessibility-context";

export default function AccessibilityPage(): ReactElement {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const { forcedColorsActive, hasFinePointer, shouldIncreaseContrast, shouldReduceMotion } =
    useAccessibility();

  return (
    <main
      data-fine-pointer={hasFinePointer}
      data-forced-colors={forcedColorsActive}
      data-increase-contrast={shouldIncreaseContrast}
      data-reduce-motion={shouldReduceMotion}
      id="main"
      tabIndex={-1}
    >
      <h1>Accessibility preferences</h1>
      <button
        disabled={refreshing}
        onClick={() => startTransition(() => router.refresh())}
        type="button"
      >
        Refresh
      </button>
    </main>
  );
}
