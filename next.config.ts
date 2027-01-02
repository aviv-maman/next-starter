import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants.js";
import createNextIntlPlugin from "next-intl/plugin";
import { validateRuntimeEnv } from "./src/env.ts";
import { DEFAULT_LOCALE } from "./src/i18n/locales.ts";
import { IMAGE_HOSTS } from "./src/lib/image-hosts.ts";
import { getSecurityHeaders, STRICT_TRANSPORT_SECURITY } from "./src/lib/security-headers.ts";

const withNextIntl = createNextIntlPlugin({
  experimental: { createMessagesDeclaration: ["./messages/en.json", "./messages/en-shared.json"] },
});

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: false,
    agentUpgrade: "security",
    globalNotFound: true,
    strictRouteTypes: true,
    turbopackRustReactCompiler: true,
  },
  async headers() {
    const common = { headers: getSecurityHeaders(), source: "/:path*" };
    if (process.env.NODE_ENV !== "production") return [common];

    return [
      common,
      {
        has: [{ key: "x-forwarded-proto", type: "header", value: "https" }],
        headers: [STRICT_TRANSPORT_SECURITY],
        source: "/:path*",
      },
    ];
  },
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ hostname, protocol: "https" as const })),
  },
  poweredByHeader: false,
  reactCompiler: true,
  rewrites() {
    // After checking public files, keep missing filenames out of the [locale] segment.
    return [{ destination: `/${DEFAULT_LOCALE}/:file`, source: "/:file([^/]*\\.[^/]*)" }];
  },
  typedRoutes: true,
};

export default function getNextConfig(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) validateRuntimeEnv(process.env, "development");
  if (phase === PHASE_PRODUCTION_SERVER) validateRuntimeEnv(process.env, "production");

  return withNextIntl(nextConfig);
}
