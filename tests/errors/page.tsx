import type { ReactElement } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const jar = await cookies();

  return jar.has("failure") || jar.has("inheritTitle") ? {} : { title: { absolute: "Recovered" } };
}

export default async function FixturePage(): Promise<ReactElement> {
  const jar = await cookies();
  if (jar.get("failure")?.value === "page") throw new Error("Synthetic failure");

  // Next.js announces the heading when the document title is still streaming.
  const heading = jar.has("inheritTitle")
    ? (await getTranslations("Common"))("appName")
    : "Recovered";

  return (
    <main id="main" tabIndex={-1}>
      <h1>{heading}</h1>
      <details>
        <summary>Details</summary>
        <p>The request succeeded.</p>
      </details>
    </main>
  );
}
