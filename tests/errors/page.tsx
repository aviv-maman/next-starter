import type { ReactElement } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();

  if (cookieStore.has("initialTitle")) return { title: { absolute: "Initial page" } };
  return cookieStore.has("failure") || cookieStore.has("inheritTitle")
    ? {}
    : { title: { absolute: "Recovered" } };
}

export default async function FixturePage(): Promise<ReactElement> {
  const cookieStore = await cookies();
  if (cookieStore.get("failure")?.value === "page") throw new Error("Synthetic failure");

  // Next.js announces the heading when the document title is still streaming.
  const heading = cookieStore.has("inheritTitle")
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
