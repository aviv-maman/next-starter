import type { ReactElement } from "react";
import RootLayout from "./[locale]/layout";
import NotFoundPage from "./[locale]/not-found";

export { generateMetadata } from "./[locale]/not-found";

// Next.js skips the [locale] layout for unmatched URLs.
export default function GlobalNotFoundPage(): ReactElement {
  return (
    <RootLayout>
      <NotFoundPage />
    </RootLayout>
  );
}
