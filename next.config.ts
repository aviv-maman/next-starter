import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants.js";
import createNextIntlPlugin from "next-intl/plugin";
import { validateRuntimeEnv } from "./src/env.ts";

const withNextIntl = createNextIntlPlugin({
  experimental: { createMessagesDeclaration: ["./messages/en.json", "./messages/en-shared.json"] },
});

const config: NextConfig = {
  experimental: { agentFeedback: false, agentUpgrade: "security", strictRouteTypes: true },
  async headers() {
    return [
      {
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'",
          },
        ],
        source: "/:path*",
      },
    ];
  },
  // OAuth callback URLs contain the authorization code and state. Omit them from next dev logs.
  logging: { incomingRequests: { ignore: [/^\/api\/auth\/callback\//] } },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Bundling drops the registration of Drizzle's Node PostgreSQL transport.
  serverExternalPackages: ["drizzle-orm"],
  typedRoutes: true,
};

export default function nextConfig(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_SERVER) {
    validateRuntimeEnv(process.env);
  }

  return withNextIntl(config);
}
