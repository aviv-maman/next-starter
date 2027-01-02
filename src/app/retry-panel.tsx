import { type FC, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getLocaleFromPathname } from "@/i18n/locales";
import type { RecoveryLabels } from "@/i18n/recovery-messages";

type RetryPanelProps = Readonly<{
  labels: RecoveryLabels;
  onRetry: () => void;
}>;

type Attempt = Readonly<{ announcement: string; url: string }>;

function routeAnnouncement(): string {
  // Next.js renders its route alert in an open shadow root.
  return document.querySelector("next-route-announcer")?.shadowRoot?.textContent?.trim() ?? "";
}

function focusAfterRetry(attempt: Attempt): void {
  // A retry can drop the skip link's fragment while keeping the same page.
  const samePage = location.href === attempt.url || `${location.href}#main` === attempt.url;
  if (document.hidden || !samePage || document.activeElement !== document.body) return;
  const heading = document.querySelector<HTMLElement>("main h1");
  if (!heading) return;
  // A streamed title can announce only the app name even when Retry failed again.
  if (!heading.hasAttribute("data-retry-heading")) {
    const announcement = routeAnnouncement();
    if (announcement && announcement !== attempt.announcement) return;
  }
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
  heading.focus();
}

export const RetryPanel: FC<RetryPanelProps> = ({ labels, onRetry }) => {
  const pathname = usePathname();
  const home = `/${getLocaleFromPathname(pathname)}`;
  const showHome = pathname !== "/" && pathname !== home && pathname !== `${home}/`;
  const attempt = useRef<Attempt | null>(null);

  useEffect(() => {
    return () => {
      const pending = attempt.current;
      if (!pending || document.hidden) return;
      // Give the route alert time to update. In WebKit it can arrive several frames later.
      window.setTimeout(() => focusAfterRetry(pending), 100);
    };
  }, []);

  const handleRetry = (): void => {
    attempt.current = { announcement: routeAnnouncement(), url: location.href };
    onRetry();
  };

  return (
    <main id="main" tabIndex={-1}>
      <h1 data-retry-heading="">{labels.failed}</h1>
      <p>{labels.hint}</p>
      <button onClick={handleRetry} type="button">
        {labels.retry}
      </button>{" "}
      {showHome && (
        <a href={home} tabIndex={0}>
          {labels.home}
        </a>
      )}
    </main>
  );
};
