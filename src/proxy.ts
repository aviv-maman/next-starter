import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { baseContentSecurityPolicy } from "@/lib/content-security-policy";

export function proxy(request: NextRequest): NextResponse {
  const nonce = randomBytes(16).toString("base64");
  const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const { key, value } = baseContentSecurityPolicy;
  const policy = `${value}; script-src 'nonce-${nonce}' 'strict-dynamic'${devEval}`;

  const headers = new Headers(request.headers);
  headers.set(key, policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(key, policy);

  return response;
}

export const config = { matcher: "/((?!api/auth/|_next/static/|_next/image$).*)" };
