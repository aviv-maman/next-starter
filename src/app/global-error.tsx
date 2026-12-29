"use client";
import type { ReactElement } from "react";
import messages from "../../messages/en-shared.json";
import { RetryPanel } from "./retry-panel";

type GlobalErrorPageProps = Readonly<{ retry: () => void }>;

export default function GlobalErrorPage({ retry }: GlobalErrorPageProps): ReactElement {
  const { Common, Errors } = messages;

  return (
    <html lang="en">
      <head>
        <title>{`${Errors.failed} · ${Common.appName}`}</title>
      </head>
      <body>
        <RetryPanel heading={Errors.failed} label={Errors.retry} onRetry={retry} />
      </body>
    </html>
  );
}
