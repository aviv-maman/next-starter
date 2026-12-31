"use client";
import { type FC, useEffect, useRef } from "react";

type RetryPanelProps = Readonly<{
  heading: string;
  label: string;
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
  const announcement = routeAnnouncement();
  if (announcement && announcement !== attempt.announcement) return;

  const heading = document.querySelector<HTMLElement>("main h1");
  if (!heading || heading.closest("[data-retry-panel]")) return;
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
  heading.focus();
}

export const RetryPanel: FC<RetryPanelProps> = ({ heading, label, onRetry }) => {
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
    <main data-retry-panel="" id="main" tabIndex={-1}>
      <h1>{heading}</h1>
      <button onClick={handleRetry} type="button">
        {label}
      </button>
    </main>
  );
};
