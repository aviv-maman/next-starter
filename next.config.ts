import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { DEFAULT_LOCALE } from "./src/i18n/locales.ts";
import { getSecurityHeaders, STRICT_TRANSPORT_SECURITY } from "./src/lib/security-headers.ts";

const withNextIntl = createNextIntlPlugin({
  experimental: { createMessagesDeclaration: ["./messages/en.json", "./messages/en-shared.json"] },
});

const config: NextConfig = {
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
  logging: {
    incomingRequests: false,
    serverFunctions: false,
  },
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactCompiler: true,
  rewrites() {
    // After checking public files, keep missing filenames out of the [locale] segment.
    return [{ destination: `/${DEFAULT_LOCALE}/:file`, source: "/:file([^/]*\\.[^/]*)" }];
  },
  typedRoutes: true,
};

export default withNextIntl(config);
