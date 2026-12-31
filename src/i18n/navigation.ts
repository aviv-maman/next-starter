import type { Route } from "next";
import { redirect as nextRedirect } from "next/navigation";
import { createNavigation } from "next-intl/navigation";
import { ROUTING } from "./routing";

export const { Link, redirect, permanentRedirect, getPathname, usePathname, useRouter } =
  createNavigation(ROUTING);

// next-intl checks the route and builds the query, but its redirect omits the fragment.
export function redirectWithHash(
  destination: Parameters<typeof getPathname>[0],
  hash: `#${string}`,
): never {
  nextRedirect(`${getPathname(destination)}${hash}` as Route);
}
