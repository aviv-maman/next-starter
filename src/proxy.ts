import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getLocaleFromPathname, URL_LOCALE_HEADER } from "@/i18n/locales";
import { ROUTING } from "@/i18n/routing";
import { BASE_CONTENT_SECURITY_POLICY } from "@/lib/security-headers";

const handleRouting = createMiddleware(ROUTING);

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const nonce = randomBytes(16).toString("base64");
  const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const { key, value } = BASE_CONTENT_SECURITY_POLICY;
  const policy = `${value}; script-src 'nonce-${nonce}' 'strict-dynamic'${devEval}`;

  // The renderer needs the nonce and the global 404 has no [locale] parameter.
  request.headers.set(key, policy);
  request.headers.set(URL_LOCALE_HEADER, getLocaleFromPathname(pathname));

  // Missing API paths, internal paths and files can still render an HTML 404.
  const skipLocaleRouting = /^\/(?:api|_next)(?:\/|$)/.test(pathname) || pathname.includes(".");
  const response = skipLocaleRouting
    ? NextResponse.next({ request: { headers: request.headers } })
    : handleRouting(request);
  response.headers.set(key, policy);

  return response;
}

export const config = { matcher: "/((?!api/auth/|api/csp-report$|_next/static/|_next/image$).*)" };
