import type { ReactElement } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";

export async function generateMetadata(): Promise<Metadata> {
  const jar = await cookies();

  return jar.has("failure") || jar.has("inheritTitle") ? {} : { title: { absolute: "Recovered" } };
}

export default async function FixturePage(): Promise<ReactElement> {
  if ((await cookies()).get("failure")?.value === "page") throw new Error("Synthetic failure");

  return (
    <main>
      <h1>Recovered</h1>
      <details>
        <summary>Details</summary>
        <p>The request succeeded.</p>
      </details>
    </main>
  );
}
