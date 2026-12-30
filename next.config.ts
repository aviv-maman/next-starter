import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants.js";
import createNextIntlPlugin from "next-intl/plugin";
import { validateRuntimeEnv } from "./src/env.ts";
import { commonSecurityHeaders, strictTransportSecurity } from "./src/lib/security-headers.ts";

const withNextIntl = createNextIntlPlugin({
  experimental: { createMessagesDeclaration: ["./messages/en.json", "./messages/en-shared.json"] },
});

const config: NextConfig = {
  experimental: {
    agentFeedback: false,
    agentUpgrade: "security",
    strictRouteTypes: true,
    turbopackRustReactCompiler: true,
  },
  async headers() {
    const common = { headers: commonSecurityHeaders, source: "/:path*" };
    if (process.env.NODE_ENV !== "production") return [common];

    return [
      common,
      {
        has: [{ key: "x-forwarded-proto", type: "header", value: "https" }],
        headers: [strictTransportSecurity],
        source: "/:path*",
      },
    ];
  },
  logging: {
    incomingRequests: { ignore: [/^\/api\/auth\/callback\//, /^\/admin(?:[/?]|$)/] },
    serverFunctions: false,
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactCompiler: true,
  serverExternalPackages: ["drizzle-orm"],
  typedRoutes: true,
};

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_SERVER) {
    validateRuntimeEnv(process.env);
  }

  return withNextIntl(config);
}
